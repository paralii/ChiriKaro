import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { AppointmentStatus } from "@domain/enum/appointment-status.enum.ts";
import type { AppointmentRecord } from "@domain/entities/booking-workflow.entity.ts";
import type { AppointmentDTO } from "@application/dto/patient/appointment.dto.ts";
import type { RescheduleAppointmentInput } from "@application/dto/patient/appointment.dto.ts";
import type { IAppointmentRepository } from "@application/interfaces/repositories/IAppointmentRepository.ts";

import type { IPublicListingIdService } from "@application/interfaces/services/IPublicListingIdService.ts";
import type { IGetPublicListingAvailabilityUseCase } from "@application/interfaces/use-cases/search/IGetPublicListingAvailabilityUseCase.ts";
import { APPOINTMENT_CHANGE_POLICY } from "@domain/policies/appointment-change.policy.ts";
import type { IAppointmentPaymentRepository } from "@application/interfaces/repositories/IAppointmentPaymentRepository.ts";
import type { IClinicRepository } from "@application/interfaces/repositories/IClinicRepository.ts";
import type { IUserRepository } from "@application/interfaces/repositories/IUserRepository.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import { Role } from "@domain/value-objects/Role.ts";
import { UserStatus } from "@domain/enum/user-statues.enum.ts";

import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { isCalendarDate } from "@shared/utils/calendar-date.ts";

import type { IReschedulePatientAppointmentUseCase } from "@application/interfaces/use-cases/patient/IReschedulePatientAppointmentUseCase.ts";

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

export class ReschedulePatientAppointmentUseCase implements IReschedulePatientAppointmentUseCase {
  constructor(
    private readonly _appointmentRepository: IAppointmentRepository,
    private readonly _listingIdService: IPublicListingIdService,
    private readonly _availabilityUseCase: IGetPublicListingAvailabilityUseCase,
    private readonly _payments: IAppointmentPaymentRepository,
    private readonly _clinics?: IClinicRepository,
    private readonly _notifications?: ICreateNotificationUseCase,
    private readonly _users?: IUserRepository,
  ) {}

  async execute(input: RescheduleAppointmentInput): Promise<AppointmentDTO> {
    if (
      !Types.ObjectId.isValid(input.patientUserId) ||
      !Types.ObjectId.isValid(input.appointmentId)
    )
      throw new BadRequestError("Appointment or patient identity is invalid");
    if (typeof input.date !== "string" || !isCalendarDate(input.date))
      throw new ValidationError("Choose a valid appointment date");
    if (
      typeof input.startsAt !== "string" ||
      Number.isNaN(Date.parse(input.startsAt))
    )
      throw new ValidationError(
        "startsAt must be a valid slot start timestamp",
      );
    if (typeof input.listingId !== "string" || input.listingId.length > 512)
      throw new ValidationError("Directory listing handle is invalid");
    const current = await this._appointmentRepository.findOwnedById(
      input.appointmentId,
      input.patientUserId,
    );
    if (!current) throw new NotFoundError("Appointment");
    if (current.status !== AppointmentStatus.CONFIRMED)
      throw new ConflictError(
        "Only paid and confirmed appointments can be rescheduled",
      );
    if (
      !(await this._payments.hasSuccessfulPayment(
        input.appointmentId,
        input.patientUserId,
      ))
    )
      throw new ConflictError(
        "Only paid and confirmed appointments can be rescheduled",
      );
    const now = new Date();
    const cutoff = new Date(
      now.getTime() + APPOINTMENT_CHANGE_POLICY.cutoffHours * 60 * 60_000,
    );
    if (current.slot.startsAt <= cutoff)
      throw new ConflictError(
        "Appointments can only be rescheduled at least 24 hours before their start time",
      );
    const claims = this._listingIdService.read(input.listingId);
    if (
      claims.clinicId !== current.clinicId ||
      claims.doctorUserId !== current.doctorUserId
    )
      throw new BadRequestError(
        "Rescheduling must use the same clinic and doctor",
      );
    const startsAt = new Date(input.startsAt);
    if (
      input.date === current.slot.localDate &&
      startsAt.getTime() === current.slot.startsAt.getTime()
    )
      return toDTO(current, this._listingIdService);
    if (current.rescheduleCount >= APPOINTMENT_CHANGE_POLICY.maximumReschedules)
      throw new ConflictError(
        "This appointment has already used its one reschedule",
      );
    if (startsAt.getTime() === current.slot.startsAt.getTime())
      throw new BadRequestError("Choose a different appointment time");
    const availability = await this._availabilityUseCase.execute(
      input.listingId,
      input.date,
    );
    const target = availability.slots.find(
      (slot) => slot.startAt.getTime() === startsAt.getTime(),
    );
    if (!target)
      throw new ConflictError(
        "That time is no longer available. Refresh availability and choose another time.",
      );
    const newSlot = {
      clinicId: current.clinicId,
      doctorUserId: current.doctorUserId,
      localDate: input.date,
      timezone: availability.clinicTimeZone,
      startsAt: target.startAt,
      endsAt: target.endAt,
      localStartTime: target.localStartTime,
      localEndTime: target.localEndTime,
    };
    if (newSlot.startsAt <= cutoff)
      throw new ConflictError(
        "Choose a new appointment time at least 24 hours from now",
      );
    const reservation = {
      clinicId: current.clinicId,
      doctorUserId: current.doctorUserId,
      localDate: input.date,
      patientUserId: input.patientUserId,
      appointmentId: input.appointmentId,
      startsAt: newSlot.startsAt,
      endsAt: newSlot.endsAt,
      holdExpiresAt: current.holdExpiresAt,
      status: "CONFIRMED" as const,
    };
    if (!(await this._appointmentRepository.reserveSlot(reservation)))
      throw new ConflictError(
        "That time was just reserved by another patient. Refresh availability and choose another time.",
      );
    const updated = await this._appointmentRepository.rescheduleOwned(
      input.appointmentId,
      input.patientUserId,
      now,
      cutoff,
      newSlot,
    );
    if (!updated) {
      await this._appointmentRepository.releaseSlot(reservation);
      throw new ConflictError(
        "The appointment changed while rescheduling. Refresh and try again.",
      );
    }
    await this._appointmentRepository.releaseSlot({
      clinicId: current.clinicId,
      doctorUserId: current.doctorUserId,
      localDate: current.slot.localDate,
      patientUserId: input.patientUserId,
      appointmentId: input.appointmentId,
      startsAt: current.slot.startsAt,
      endsAt: current.slot.endsAt,
      holdExpiresAt: current.holdExpiresAt,
    });
    await this.notifyRescheduled(current, updated);
    return toDTO(updated, this._listingIdService);
  }

  private async notifyRescheduled(
    previous: AppointmentRecord,
    updated: AppointmentRecord,
  ): Promise<void> {
    if (!this._notifications) return;
    const recipients = new Map<string, string>([
      [updated.patientUserId, "/patient/appointments"],
      [updated.doctorUserId, "/doctor/queue"],
    ]);
    const [clinic, members] = await Promise.all([
      this._clinics?.findById(updated.clinicId).catch(() => null) ?? null,
      this._users?.findByClinic(updated.clinicId).catch(() => []) ?? [],
    ]);
    if (clinic?.ownerAdminId)
      recipients.set(clinic.ownerAdminId, "/clinic/queue");
    for (const member of members) {
      if (member.role === Role.STAFF && member.status === UserStatus.ACTIVE)
        recipients.set(member.id, "/staff/queue");
    }
    await Promise.all(
      [...recipients].map(async ([userId, targetPath]) => {
        try {
          await this._notifications!.execute({
            userId,
            type: NotificationType.APPOINTMENT_RESCHEDULED,
            title: "Appointment rescheduled",
            message: `An appointment at ${updated.clinicNameSnapshot} with ${updated.doctorNameSnapshot} was moved from ${previous.slot.localDate} at ${previous.slot.localStartTime} to ${updated.slot.localDate} at ${updated.slot.localStartTime}.`,
            targetPath: userId === updated.patientUserId
              ? `/patient/appointments/${updated.id}`
              : targetPath,
            eventKey: `appointment:${updated.id}:rescheduled:${updated.rescheduleCount}:${userId}`,
          });
        } catch {
          // Appointment state remains authoritative if notification delivery fails.
        }
      }),
    );
  }
}
