import { createHash } from "node:crypto";
import { Types } from "mongoose";
import type { AppointmentRecord } from "@domain/entities/booking-workflow.entity.ts";
import type { AppointmentDTO } from "@application/dto/patient/appointment.dto.ts";
import type { IAppointmentRepository } from "@application/interfaces/repositories/IAppointmentRepository.ts";

import type { IPublicListingIdService } from "@application/interfaces/services/IPublicListingIdService.ts";
import { APPOINTMENT_CHANGE_POLICY } from "@domain/policies/appointment-change.policy.ts";

import { BadRequestError, NotFoundError } from "@shared/errors/index.ts";

import type { IGetPatientAppointmentUseCase } from "@application/interfaces/use-cases/patient/IGetPatientAppointmentUseCase.ts";

function toDTO(
  appointment: AppointmentRecord,
  listingIdService: IPublicListingIdService,
): AppointmentDTO {
  return {
    appointmentId: appointment.id,
    reference: `CK-${appointment.createdAt.toISOString().slice(0, 10).replaceAll("-", "")}-${createHash("sha256").update(appointment.id).digest("hex").slice(0, 6).toUpperCase()}`,
    listingId: listingIdService.create({
      clinicId: appointment.clinicId,
      doctorUserId: appointment.doctorUserId,
    }),
    clinicName: appointment.clinicNameSnapshot,
    doctorName: appointment.doctorNameSnapshot,
    localDate: appointment.slot.localDate,
    timeZone: appointment.slot.timezone,
    startsAt: appointment.slot.startsAt,
    endsAt: appointment.slot.endsAt,
    localStartTime: appointment.slot.localStartTime,
    localEndTime: appointment.slot.localEndTime,
    feeAmountMinor: appointment.feeSnapshot.amountMinor,
    feeCurrency: appointment.feeSnapshot.currency,
    status: appointment.status,
    holdExpiresAt: appointment.holdExpiresAt,
    holdExpired: appointment.holdExpiresAt <= new Date(),
    changeWindowOpen:
      appointment.slot.startsAt.getTime() >
      Date.now() + APPOINTMENT_CHANGE_POLICY.cutoffHours * 60 * 60_000,
    createdAt: appointment.createdAt,
    rescheduleCount: appointment.rescheduleCount,
    changeHistory: appointment.changeHistory,
    cancellationRequest: appointment.cancellationRequest
      ? {
          status: appointment.cancellationRequest.status,
          reason: appointment.cancellationRequest.reason,
          requestedAt: appointment.cancellationRequest.requestedAt,
          reviewedAt: appointment.cancellationRequest.reviewedAt,
          reviewReason: appointment.cancellationRequest.reviewReason,
          refundAmountMinor: appointment.cancellationRequest.refundAmountMinor,
        }
      : null,
  };
}

export class GetPatientAppointmentUseCase implements IGetPatientAppointmentUseCase {
  constructor(
    private readonly _appointmentRepository: IAppointmentRepository,
    private readonly _listingIdService: IPublicListingIdService,
  ) {}

  async execute(
    appointmentId: string,
    patientUserId: string,
  ): Promise<AppointmentDTO> {
    if (!/^[a-f\d]{24}$/i.test(patientUserId))
      throw new BadRequestError("Authenticated patient identity is invalid");
    if (!Types.ObjectId.isValid(appointmentId))
      throw new BadRequestError("Appointment id is invalid");
    const appointment = await this._appointmentRepository.findOwnedById(
      appointmentId,
      patientUserId,
    );
    if (!appointment) throw new NotFoundError("Appointment");
    return toDTO(appointment, this._listingIdService);
  }
}
