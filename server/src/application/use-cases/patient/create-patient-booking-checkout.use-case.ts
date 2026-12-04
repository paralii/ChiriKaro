import { createHash } from "node:crypto";
import { Types } from "mongoose";
import type { IAppointmentRepository } from "@application/interfaces/repositories/IAppointmentRepository.ts";
import type { IClinicRepository } from "@application/interfaces/repositories/IClinicRepository.ts";
import type { IDoctorRepository } from "@application/interfaces/repositories/IDoctorRepository.ts";
import type { IPublicListingIdService } from "@application/interfaces/services/IPublicListingIdService.ts";
import type { IGetPublicListingAvailabilityUseCase } from "@application/interfaces/use-cases/search/IGetPublicListingAvailabilityUseCase.ts";
import {
  AppointmentBookingIntentModel,
  type IAppointmentBookingIntentDocument,
} from "@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { IDebitWalletBookingUseCase } from "@application/interfaces/use-cases/wallet/IDebitWalletBookingUseCase.ts";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { isCalendarDate } from "@shared/utils/calendar-date.ts";

import type {
  BookingCheckoutInput,
  BookingOrderDTO,
} from "@application/interfaces/use-cases/patient/booking-checkout.dto.ts";
import type { ICreatePatientBookingCheckoutUseCase } from "@application/interfaces/use-cases/patient/ICreatePatientBookingCheckoutUseCase.ts";
import type { IProcessPatientBookingWalletPaymentUseCase } from "@application/interfaces/use-cases/patient/IProcessPatientBookingWalletPaymentUseCase.ts";

export class CreatePatientBookingCheckoutUseCase implements ICreatePatientBookingCheckoutUseCase {
  constructor(
    private readonly razorpay: IPaymentGateway,
    private readonly appointments: IAppointmentRepository,
    private readonly clinics: IClinicRepository,
    private readonly doctors: IDoctorRepository,
    private readonly listingIds: IPublicListingIdService,
    private readonly availability: IGetPublicListingAvailabilityUseCase,
    private readonly walletPayment: IProcessPatientBookingWalletPaymentUseCase,
    private readonly debitWallet?: IDebitWalletBookingUseCase,
  ) {}

  async execute(input: BookingCheckoutInput) {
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
    const paymentMethod =
      input.paymentMethod === undefined ? "RAZORPAY" : input.paymentMethod;
    if (paymentMethod !== "RAZORPAY" && paymentMethod !== "WALLET")
      throw new ValidationError("Choose Razorpay or wallet payment");
    if (paymentMethod === "WALLET" && !this.debitWallet)
      throw new ConflictError("Wallet payment is unavailable");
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
      if (previous.paymentMethod !== paymentMethod)
        throw new ConflictError(
          "This idempotency key was already used with another payment method",
        );
      if (
        previous.status === "PENDING" &&
        (previous.providerOrderId || previous.paymentMethod === "WALLET")
      )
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
      try {
        return await this.walletPayment.execute(intent);
      } catch (error) {
        if ((error as { code?: number }).code === 11000)
          throw new ConflictError(
            "This booking request is already being processed. Check My Appointments before retrying.",
          );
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

  private orderDTO(intent: IAppointmentBookingIntentDocument): BookingOrderDTO {
    if (intent.paymentMethod === "WALLET")
      return {
        bookingIntentId: intent._id.toString(),
        orderId:
          intent.providerOrderId ?? `wallet_order_${intent._id.toString()}`,
        amountMinor: intent.amountMinor,
        currency: intent.currency,
        keyId: "",
        mode: "WALLET" as const,
        status: intent.status,
      };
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
}
