import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { AppointmentStatus } from "@domain/enum/appointment-status.enum.ts";
import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import type { AppointmentRecord } from "@domain/entities/booking-workflow.entity.ts";
import type { IAppointmentRepository } from "@application/interfaces/repositories/IAppointmentRepository.ts";
import type { IClinicRepository } from "@application/interfaces/repositories/IClinicRepository.ts";
import type { IDoctorRepository } from "@application/interfaces/repositories/IDoctorRepository.ts";
import type { IPublicListingIdService } from "@application/interfaces/services/IPublicListingIdService.ts";
import type { IGetPublicListingAvailabilityUseCase } from "@application/interfaces/use-cases/search/IGetPublicListingAvailabilityUseCase.ts";
import {
  AppointmentBookingIntentModel,
  type IAppointmentBookingIntentDocument,
} from "@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
import { WalletLedgerEntryModel } from "@infrastructure/database/mongodb/models/WalletLedgerEntryModel.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { IWalletUseCase } from "@application/interfaces/use-cases/wallet/IWalletUseCase.ts";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { isCalendarDate } from "@shared/utils/calendar-date.ts";

type BookingInput = {
  patientUserId: string;
  listingId: unknown;
  date: unknown;
  startsAt: unknown;
  idempotencyKey: unknown;
  paymentMethod?: unknown;
};
export class PatientBookingCheckoutUseCase {
  constructor(
    private readonly razorpay: IPaymentGateway,
    private readonly appointments: IAppointmentRepository,
    private readonly clinics: IClinicRepository,
    private readonly doctors: IDoctorRepository,
    private readonly listingIds: IPublicListingIdService,
    private readonly availability: IGetPublicListingAvailabilityUseCase,
    private readonly wallet?: IWalletUseCase,
  ) {}

  async createOrder(input: BookingInput) {
    if (!Types.ObjectId.isValid(input.patientUserId))
      throw new BadRequestError("Patient identity is invalid");
    if (
      typeof input.listingId !== "string" ||
      input.listingId.length > 512 ||
      typeof input.date !== "string" ||
      !isCalendarDate(input.date) ||
      typeof input.startsAt !== "string" ||
      Number.isNaN(Date.parse(input.startsAt))
    )
      throw new ValidationError("Clinic, doctor, date and time are required");
    if (
      typeof input.idempotencyKey !== "string" ||
      !/^[A-Za-z0-9._:-]{16,128}$/.test(input.idempotencyKey)
    )
      throw new ValidationError(
        "Idempotency-Key must contain 16 to 128 safe characters",
      );
    const paymentMethod = input.paymentMethod === undefined ? "RAZORPAY" : input.paymentMethod;
    if (paymentMethod !== "RAZORPAY" && paymentMethod !== "WALLET") throw new ValidationError("Choose Razorpay or wallet payment");
    if (paymentMethod === "WALLET" && !this.wallet) throw new ConflictError("Wallet payment is unavailable");
    const claims = this.listingIds.read(input.listingId);
    const startsAt = new Date(input.startsAt);
    const fingerprint = createHash("sha256")
      .update(
        JSON.stringify([
          claims.clinicId,
          claims.doctorUserId,
          input.date,
          startsAt.toISOString(),
          paymentMethod,
        ]),
      )
      .digest("hex");
    const previous = await AppointmentBookingIntentModel.findOne({
      patientUserId: new Types.ObjectId(input.patientUserId),
      idempotencyKey: input.idempotencyKey,
    }).exec();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConflictError(
          "This Idempotency-Key was already used for another booking",
        );
      if (previous.paymentMethod !== paymentMethod) throw new ConflictError("This idempotency key was already used with another payment method");
      if (previous.status === "PENDING" && (previous.providerOrderId || previous.paymentMethod === "WALLET"))
        return this.orderDTO(previous);
      if (["PROCESSING", "SUCCEEDED", "REVIEW"].includes(previous.status))
        throw new ConflictError(
          "This payment attempt is already being processed",
        );
      throw new ConflictError(
        "This payment attempt cannot be retried. Start a new booking request.",
      );
    }
    const dated = await this.availability.execute(input.listingId, input.date);
    const slot = dated.slots.find(
      (candidate) => candidate.startAt.getTime() === startsAt.getTime(),
    );
    if (!slot)
      throw new ConflictError(
        "That time is no longer available. Refresh availability and choose another time.",
      );
    const [clinic, doctor] = await Promise.all([
      this.clinics.findById(claims.clinicId),
      this.doctors.findByUserId(claims.doctorUserId),
    ]);
    if (
      !clinic ||
      !doctor ||
      doctor.clinicId !== claims.clinicId ||
      doctor.consultationFee === null ||
      doctor.consultationFee <= 0
    )
      throw new NotFoundError("Bookable clinic and doctor listing");
    const amountMinor = Math.round(doctor.consultationFee * 100);
    if (!Number.isSafeInteger(amountMinor) || amountMinor < 1)
      throw new ValidationError("The consultation fee is not payable");
    const intent = await AppointmentBookingIntentModel.create({
      patientUserId: new Types.ObjectId(input.patientUserId),
      clinicId: new Types.ObjectId(claims.clinicId),
      doctorUserId: new Types.ObjectId(claims.doctorUserId),
      clinicName: clinic.name,
      doctorName: `${doctor.firstName} ${doctor.lastName}`,
      listingId: input.listingId,
      localDate: input.date,
      timeZone: dated.clinicTimeZone,
      startsAt: slot.startAt,
      endsAt: slot.endAt,
      localStartTime: slot.localStartTime,
      localEndTime: slot.localEndTime,
      amountMinor,
      currency: "INR",
      idempotencyKey: input.idempotencyKey,
      fingerprint,
      paymentMethod,
      status: "PENDING",
    });
    if (paymentMethod === "WALLET") {
      try { return await this.processWalletBooking(intent); }
      catch (error) {
        if ((error as { code?: number }).code === 11000) throw new ConflictError("This booking request is already being processed. Check My Appointments before retrying.");
        throw error;
      }
    }
    try {
      const order = await this.razorpay.createOrder(
        amountMinor,
        "INR",
        `booking_${intent._id.toString()}`,
      );
      intent.providerOrderId = order.id;
      await intent.save();
      return this.orderDTO(intent);
    } catch (error) {
      await AppointmentBookingIntentModel.deleteOne({
        _id: intent._id,
        status: "PENDING",
      }).exec();
      throw error;
    }
  }

  private async processWalletBooking(source: IAppointmentBookingIntentDocument) {
    if (!this.wallet) throw new ConflictError("Wallet payment is unavailable");
    const previousDebit = await WalletLedgerEntryModel.findOne({ ownerId: source.patientUserId, idempotencyKey: `booking:${source._id.toString()}:wallet-debit` }).lean().exec();
    if (!previousDebit) {
      const intentState = await AppointmentBookingIntentModel.findById(source._id).select({ status: 1 }).lean().exec();
      if (intentState?.status !== "PENDING") return intentState ? this.statusDTO(await AppointmentBookingIntentModel.findById(source._id).exec() as IAppointmentBookingIntentDocument) : (() => { throw new NotFoundError("Booking request"); })();
    }
    const intent = await AppointmentBookingIntentModel.findOneAndUpdate(
      { _id: source._id, status: "PENDING", paymentMethod: "WALLET" },
      { $set: { status: "PROCESSING", providerOrderId: `wallet_order_${source._id.toString()}`, providerPaymentId: `wallet_payment_${source._id.toString()}` } },
      { returnDocument: "after" },
    ).exec();
    const active = intent ?? await AppointmentBookingIntentModel.findById(source._id).exec();
    if (!active) throw new NotFoundError("Booking request");
    if (active.status !== "PROCESSING") return this.statusDTO(active);
    try {
      if (active.appointmentId) return this.capture(active, active.providerPaymentId!);
      await this.wallet.debitBooking({ ownerId: active.patientUserId.toString(), bookingId: active._id.toString(), amountMinor: active.amountMinor });
      const result = await this.capture(active, active.providerPaymentId!);
      if (result.paymentStatus === "REVIEW") await this.wallet.reverseBookingDebit({ ownerId: active.patientUserId.toString(), bookingId: active._id.toString(), amountMinor: active.amountMinor });
      return result;
    } catch (error) {
      const latest = await AppointmentBookingIntentModel.findById(active._id).exec();
      if (latest?.status !== "SUCCEEDED" && latest?.status !== "REVIEW") {
        await this.wallet.reverseBookingDebit({ ownerId: active.patientUserId.toString(), bookingId: active._id.toString(), amountMinor: active.amountMinor }).catch(() => undefined);
        await AppointmentBookingIntentModel.updateOne({ _id: active._id, status: "PROCESSING" }, { $set: { status: "FAILED", reviewReason: "Wallet booking failed and the debit was reversed." } }).exec();
      }
      throw error;
    }
  }

  async verify(
    intentId: string,
    patientUserId: string,
    orderId: unknown,
    paymentId: unknown,
    signature: unknown,
  ) {
    const intent = await this.ownedIntent(intentId, patientUserId);
    if (intent.status === "SUCCEEDED" || intent.status === "REVIEW")
      return this.statusDTO(intent);
    const payload = this.razorpay.assertCheckoutPayload(
      orderId,
      paymentId,
      signature,
    );
    if (
      intent.providerOrderId !== payload.orderId ||
      !this.razorpay.verifyCheckoutSignature(
        payload.orderId,
        payload.paymentId,
        payload.signature,
      )
    )
      throw new BadRequestError("Payment verification details are invalid");
    const payment = await this.razorpay.fetchPayment(payload.paymentId);
    if (
      payment.order_id !== payload.orderId ||
      payment.amount !== intent.amountMinor ||
      payment.currency !== intent.currency
    )
      throw new BadRequestError("Payment does not match this booking");
    if (payment.status !== "captured" || !payment.captured)
      return this.statusDTO(intent);
    return this.capture(intent, payload.paymentId);
  }

  async confirmTest(intentId: string, patientUserId: string) {
    if (this.razorpay.getMode() !== "MOCK")
      throw new BadRequestError("Test payments are not enabled");
    const intent = await this.ownedIntent(intentId, patientUserId);
    if (!intent.providerOrderId?.startsWith("test_order_"))
      throw new ConflictError("A test payment order was not created");
    return this.capture(intent, `test_payment_${intent._id.toString()}`);
  }

  async status(intentId: string, patientUserId: string) {
    return this.statusDTO(await this.ownedIntent(intentId, patientUserId));
  }

  async handleWebhookOrder(
    orderId: string,
    paymentId: string,
    amount: number,
    currency: string,
    event: "payment.failed" | "payment.captured",
    eventId?: string,
  ) {
    const intent = await AppointmentBookingIntentModel.findOne({
      providerOrderId: orderId,
    }).exec();
    if (!intent) return false;
    if (amount !== intent.amountMinor || currency !== intent.currency)
      throw new BadRequestError("Webhook payment does not match booking order");
    if (event === "payment.failed") {
      await AppointmentBookingIntentModel.updateOne(
        { _id: intent._id, status: "PENDING" },
        { $set: { status: "FAILED", providerPaymentId: paymentId } },
      ).exec();
      return true;
    }
    await this.capture(intent, paymentId, eventId);
    return true;
  }

  private async capture(
    source: IAppointmentBookingIntentDocument,
    paymentId: string,
    eventId?: string,
  ) {
    let intent = await AppointmentBookingIntentModel.findOneAndUpdate(
      { _id: source._id, status: "PENDING" },
      { $set: { status: "PROCESSING", providerPaymentId: paymentId } },
      { returnDocument: "after" },
    ).exec();
    if (!intent) {
      intent = await AppointmentBookingIntentModel.findById(source._id).exec();
      if (!intent) throw new NotFoundError("Booking request");
      if (intent.status !== "PROCESSING") return this.statusDTO(intent);
      if (!intent.appointmentId) {
        const existing = await this.appointments.findByIdempotencyKey(
          intent.patientUserId.toString(),
          intent.idempotencyKey,
        );
        if (!existing) return this.statusDTO(intent);
        intent =
          (await AppointmentBookingIntentModel.findOneAndUpdate(
            { _id: intent._id, status: "PROCESSING", appointmentId: null },
            { $set: { appointmentId: new Types.ObjectId(existing.id) } },
            { returnDocument: "after" },
          ).exec()) ?? intent;
        if (!intent.appointmentId) return this.statusDTO(intent);
      }
    }
    if (intent.status === "PROCESSING" && !intent.appointmentId) {
      const clinic = await this.clinics.findById(intent.clinicId.toString());
      const doctor = await this.doctors.findByUserId(
        intent.doctorUserId.toString(),
      );
      if (
        !clinic ||
        !doctor ||
        doctor.consultationFee === null ||
        Math.round(doctor.consultationFee * 100) !== intent.amountMinor
      ) {
        await AppointmentBookingIntentModel.updateOne(
          { _id: intent._id, status: "PROCESSING" },
          {
            $set: {
              status: "REVIEW",
              reviewReason:
                "Captured payment could not be matched to the current clinic fee.",
            },
          },
        ).exec();
        return this.statusDTO(
          (await AppointmentBookingIntentModel.findById(intent._id).exec())!,
        );
      }
      const available = await this.availability.execute(
        intent.listingId,
        intent.localDate,
      );
      const slot = available.slots.find(
        (candidate) =>
          candidate.startAt.getTime() === intent!.startsAt.getTime(),
      );
      const appointmentId = new Types.ObjectId().toString();
      const now = new Date();
      const reservation = {
        clinicId: intent.clinicId.toString(),
        doctorUserId: intent.doctorUserId.toString(),
        localDate: intent.localDate,
        patientUserId: intent.patientUserId.toString(),
        appointmentId,
        startsAt: intent.startsAt,
        endsAt: intent.endsAt,
        holdExpiresAt: now,
        status: "CONFIRMED" as const,
      };
      if (!slot || !(await this.appointments.reserveSlot(reservation))) {
        await AppointmentBookingIntentModel.updateOne(
          { _id: intent._id, status: "PROCESSING" },
          {
            $set: {
              status: "REVIEW",
              providerPaymentId: paymentId,
              reviewReason:
                "Payment was captured but the selected time became unavailable.",
            },
          },
        ).exec();
        return this.statusDTO(
          (await AppointmentBookingIntentModel.findById(intent._id).exec())!,
        );
      }
      const record: AppointmentRecord = {
        id: appointmentId,
        patientUserId: intent.patientUserId.toString(),
        clinicId: intent.clinicId.toString(),
        doctorUserId: intent.doctorUserId.toString(),
        clinicNameSnapshot: intent.clinicName,
        doctorNameSnapshot: intent.doctorName,
        slot: {
          clinicId: intent.clinicId.toString(),
          doctorUserId: intent.doctorUserId.toString(),
          localDate: intent.localDate,
          timezone: intent.timeZone,
          startsAt: slot.startAt,
          endsAt: slot.endAt,
          localStartTime: slot.localStartTime,
          localEndTime: slot.localEndTime,
        },
        feeSnapshot: {
          amountMinor: intent.amountMinor,
          currency: intent.currency,
        },
        status: AppointmentStatus.CONFIRMED,
        idempotencyKey: intent.idempotencyKey,
        requestFingerprint: intent.fingerprint,
        holdExpiresAt: now,
        rescheduleCount: 0,
        changeHistory: [],
        createdAt: now,
        updatedAt: now,
      };
      try {
        await this.appointments.create(record);
        intent =
          (await AppointmentBookingIntentModel.findOneAndUpdate(
            { _id: intent._id, status: "PROCESSING", appointmentId: null },
            { $set: { appointmentId: new Types.ObjectId(appointmentId) } },
            { returnDocument: "after" },
          ).exec()) ?? intent;
      } catch (error) {
        await this.appointments.releaseSlot(reservation);
        throw error;
      }
    }
    if (intent.appointmentId) {
      try {
        await AppointmentPaymentModel.updateOne(
          { appointmentId: intent.appointmentId },
          {
            $setOnInsert: {
              patientUserId: intent.patientUserId,
              amountMinor: intent.amountMinor,
              currency: intent.currency,
              status: PaymentStatus.SUCCEEDED,
              providerOrderId: intent.providerOrderId,
              providerPaymentId: paymentId,
              paymentMethod: intent.paymentMethod,
              ...(eventId ? { lastWebhookEventId: eventId } : {}),
            },
          },
          { upsert: true },
        ).exec();
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
      }
      await AppointmentBookingIntentModel.updateOne(
        { _id: intent._id, status: "PROCESSING" },
        { $set: { status: "SUCCEEDED", providerPaymentId: paymentId } },
      ).exec();
    }
    return this.statusDTO(
      (await AppointmentBookingIntentModel.findById(intent._id).exec())!,
    );
  }

  private async ownedIntent(id: string, patientUserId: string) {
    if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(patientUserId))
      throw new BadRequestError("Booking request identity is invalid");
    const intent = await AppointmentBookingIntentModel.findOne({
      _id: new Types.ObjectId(id),
      patientUserId: new Types.ObjectId(patientUserId),
    }).exec();
    if (!intent) throw new NotFoundError("Booking request");
    return intent;
  }
  private orderDTO(intent: IAppointmentBookingIntentDocument) {
    if (intent.paymentMethod === "WALLET") return { bookingIntentId: intent._id.toString(), orderId: intent.providerOrderId ?? `wallet_order_${intent._id.toString()}`, amountMinor: intent.amountMinor, currency: intent.currency, keyId: "", mode: "WALLET" as const, status: intent.status };
    const mode = intent.providerOrderId?.startsWith("test_order_")
      ? "MOCK"
      : "RAZORPAY";
    return {
      bookingIntentId: intent._id.toString(),
      orderId: intent.providerOrderId!,
      amountMinor: intent.amountMinor,
      currency: intent.currency,
      keyId: mode === "MOCK" ? "" : this.razorpay.getPublicKeyId(),
      mode,
      status: intent.status,
    };
  }
  private statusDTO(intent: IAppointmentBookingIntentDocument) {
    return {
      bookingIntentId: intent._id.toString(),
      paymentStatus: intent.status,
      appointmentStatus:
        intent.status === "SUCCEEDED" ? "CONFIRMED" : "NOT_CONFIRMED",
      appointmentId: intent.appointmentId?.toString() ?? null,
      reviewRequired: intent.status === "REVIEW",
      reviewReason: intent.reviewReason,
    };
  }
}
