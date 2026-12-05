import { Types } from "mongoose";
import { AppointmentStatus } from "@domain/enum/appointment-status.enum.ts";
import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import type { AppointmentRecord } from "@domain/entities/booking-workflow.entity.ts";
import type { IAppointmentRepository } from "@application/interfaces/repositories/IAppointmentRepository.ts";
import type { IClinicRepository } from "@application/interfaces/repositories/IClinicRepository.ts";
import type { IDoctorRepository } from "@application/interfaces/repositories/IDoctorRepository.ts";
import type { IGetPublicListingAvailabilityUseCase } from "@application/interfaces/use-cases/search/IGetPublicListingAvailabilityUseCase.ts";
import {
  AppointmentBookingIntentModel,
  type IAppointmentBookingIntentDocument,
} from "@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";

import { NotFoundError } from "@shared/errors/index.ts";

import type { BookingCaptureInput } from "@application/interfaces/use-cases/patient/booking-checkout.dto.ts";
import type { ICapturePatientBookingPaymentUseCase } from "@application/interfaces/use-cases/patient/ICapturePatientBookingPaymentUseCase.ts";

export class CapturePatientBookingPaymentUseCase implements ICapturePatientBookingPaymentUseCase {
  constructor(
    private readonly appointments: IAppointmentRepository,
    private readonly clinics: IClinicRepository,
    private readonly doctors: IDoctorRepository,
    private readonly availability: IGetPublicListingAvailabilityUseCase,
  ) {}

  async execute({ intent: source, paymentId, eventId }: BookingCaptureInput) {
    let intent = await AppointmentBookingIntentModel.findOneAndUpdate(
      { _id: source._id, status: { $in: ["PENDING", "PROCESSING"] } },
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
