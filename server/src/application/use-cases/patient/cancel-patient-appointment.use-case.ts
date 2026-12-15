import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { AppointmentStatus } from "@domain/enum/appointment-status.enum.ts";
import type { AppointmentRecord } from "@domain/entities/booking-workflow.entity.ts";
import type { AppointmentDTO } from "@application/dto/patient/appointment.dto.ts";
import type { IAppointmentRepository } from "@application/interfaces/repositories/IAppointmentRepository.ts";
import type { IPublicListingIdService } from "@application/interfaces/services/IPublicListingIdService.ts";
import { APPOINTMENT_CHANGE_POLICY } from "@domain/policies/appointment-change.policy.ts";
import type { IAppointmentPaymentRepository } from "@application/interfaces/repositories/IAppointmentPaymentRepository.ts";
import type { IQueueRepository } from "@application/interfaces/repositories/IQueueRepository.ts";
import type { IClinicRepository } from "@application/interfaces/repositories/IClinicRepository.ts";
import { QueueEntryStatus } from "@domain/enum/queue-entry-status.enum.ts";
import type { ICreditWalletRefundUseCase } from "@application/interfaces/use-cases/wallet/ICreditWalletRefundUseCase.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";

import type { ICancelPatientAppointmentUseCase } from "@application/interfaces/use-cases/patient/ICancelPatientAppointmentUseCase.ts";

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

export class CancelPatientAppointmentUseCase implements ICancelPatientAppointmentUseCase {
  constructor(
    private readonly _appointmentRepository: IAppointmentRepository,
    private readonly _listingIdService: IPublicListingIdService,
    private readonly _payments: IAppointmentPaymentRepository,
    private readonly _creditWalletRefund?: ICreditWalletRefundUseCase,
    private readonly _notifications?: ICreateNotificationUseCase,
    private readonly _queue?: IQueueRepository,
    private readonly _clinics?: IClinicRepository,
  ) {}

  async execute(
    appointmentId: string,
    patientUserId: string,
    reason: string,
  ): Promise<AppointmentDTO> {
    if (
      !Types.ObjectId.isValid(patientUserId) ||
      !Types.ObjectId.isValid(appointmentId)
    )
      throw new BadRequestError("Appointment or patient identity is invalid");
    const current = await this._appointmentRepository.findOwnedById(
      appointmentId,
      patientUserId,
    );
    if (!current) throw new NotFoundError("Appointment");
    const cleanReason = typeof reason === "string" ? reason.trim() : "";
    if (!cleanReason || cleanReason.length > 1000)
      throw new ValidationError(
        "Cancellation reason must be between 1 and 1000 characters",
      );
    if (current.cancellationRequest?.status === "PENDING_REVIEW") {
      await this.notifyCancellation(
        current,
        current.cancellationRequest.status,
        current.cancellationRequest.refundAmountMinor,
      );
      return {
        ...toDTO(current, this._listingIdService),
        cancellationRefundReviewStatus: "PENDING_REVIEW",
      };
    }
    if (current.status === AppointmentStatus.CANCELLED) {
      if (
        current.cancellationRequest?.status === "AUTO_APPROVED" &&
        current.cancellationRequest.refundAmountMinor > 0
      ) {
        if (!this._creditWalletRefund)
          throw new ConflictError("Wallet credit service is unavailable");
        await this._creditWalletRefund.execute({
          ownerId: patientUserId,
          refundId: appointmentId,
          amountMinor: current.cancellationRequest.refundAmountMinor,
        });
        await this.notifyCancellation(
          current,
          current.cancellationRequest.status,
          current.cancellationRequest.refundAmountMinor,
        );
      }
      return toDTO(current, this._listingIdService);
    }
    const queueEntry = await this._queue?.findByAppointmentId(appointmentId);
    const checkedInAndWaiting = Boolean(
      queueEntry &&
        [QueueEntryStatus.WAITING, QueueEntryStatus.SKIPPED].includes(
          queueEntry.status,
        ),
    );
    if (
      ![
        AppointmentStatus.CONFIRMED,
        AppointmentStatus.PENDING_PAYMENT,
      ].includes(current.status)
    )
      throw new ConflictError("This appointment can no longer be cancelled");
    const now = new Date();
    if (current.slot.startsAt <= now && !checkedInAndWaiting)
      throw new ConflictError(
        "An appointment that has already started cannot be cancelled",
      );
    const cutoff = new Date(
      now.getTime() + APPOINTMENT_CHANGE_POLICY.cutoffHours * 60 * 60_000,
    );
    const payment =
      current.status === AppointmentStatus.CONFIRMED
        ? await this._payments.successfulPaymentAmount(
            appointmentId,
            patientUserId,
          )
        : null;
    if (current.status === AppointmentStatus.CONFIRMED && payment === null)
      throw new ConflictError(
        "Payment status could not be confirmed. Refresh and try again.",
      );
    if (payment && !payment.eligibleForWalletCredit)
      throw new ConflictError(
        "This appointment payment is already reserved for settlement or refund review. Contact the clinic to resolve it before cancellation.",
      );
    const paidAmount = payment?.amountMinor ?? null;
    const outcome =
      paidAmount === null || current.slot.startsAt > cutoff
        ? ("AUTO_APPROVED" as const)
        : ("PENDING_REVIEW" as const);
    const cancelled = await this._appointmentRepository.cancelOwned(
      appointmentId,
      patientUserId,
      now,
      cutoff,
      cleanReason,
      outcome,
      paidAmount ?? 0,
      checkedInAndWaiting,
    );
    if (!cancelled)
      throw new ConflictError(
        "The appointment changed while cancellation was being processed. Refresh and try again.",
      );

    if (outcome === "AUTO_APPROVED" && queueEntry && this._queue) {
      await this._queue.transitionStatusForClinic({
        queueEntryId: queueEntry.id,
        clinicId: current.clinicId,
        expectedStatus: queueEntry.status,
        nextStatus: QueueEntryStatus.CANCELLED,
        actorUserId: patientUserId,
        actorRole: "PATIENT",
        changedAt: now,
      });
    }

    if (
      outcome === "AUTO_APPROVED" &&
      paidAmount !== null &&
      !this._creditWalletRefund
    )
      throw new ConflictError("Wallet credit service is unavailable");

    if (outcome === "AUTO_APPROVED")
      await this._appointmentRepository.releaseSlot({
        clinicId: cancelled.clinicId,
        doctorUserId: cancelled.doctorUserId,
        localDate: cancelled.slot.localDate,
        patientUserId,
        appointmentId,
        startsAt: cancelled.slot.startsAt,
        endsAt: cancelled.slot.endsAt,
        holdExpiresAt: cancelled.holdExpiresAt,
      });
    if (outcome === "AUTO_APPROVED" && paidAmount !== null) {
      await this._creditWalletRefund!.execute({
        ownerId: patientUserId,
        refundId: appointmentId,
        amountMinor: paidAmount,
      });
    }
    const finalRequest = cancelled.cancellationRequest;
    if (finalRequest)
      await this.notifyCancellation(
        cancelled,
        finalRequest.status,
        finalRequest.refundAmountMinor,
      );
    return {
      ...toDTO(cancelled, this._listingIdService),
      cancellationRefundReviewStatus:
        outcome === "PENDING_REVIEW" ? "PENDING_REVIEW" : "NOT_REQUIRED",
    };
  }

  private async notifyCancellation(
    appointment: AppointmentRecord,
    status: string,
    refundAmountMinor: number,
  ): Promise<void> {
    if (!this._notifications) return;
    const automatic = status === "AUTO_APPROVED";
    const appointmentId = appointment.id;
    const patientId = appointment.patientUserId;
    try {
      await this._notifications.execute({
        userId: patientId,
        type: automatic
          ? NotificationType.APPOINTMENT_CANCELLATION_APPROVED
          : NotificationType.APPOINTMENT_CANCELLATION_REQUESTED,
        title: automatic
          ? "Appointment canceled"
          : "Cancellation sent for review",
        message: automatic
          ? refundAmountMinor > 0
            ? "Your appointment was canceled and its fee was credited to your wallet."
            : "Your unpaid appointment was canceled."
          : "Your appointment remains confirmed until the clinic reviews your cancellation request.",
        targetPath: `/patient/appointments/${appointmentId}`,
        eventKey: `appointment:${appointmentId}:cancellation:${status}`,
      });
    } catch {
      /* Financial state remains authoritative if notification storage is unavailable. */
    }
    const clinic = await this._clinics
      ?.findById(appointment.clinicId)
      .catch(() => null);
    const recipients = [
      appointment.doctorUserId,
      ...(clinic?.ownerAdminId ? [clinic.ownerAdminId] : []),
    ];
    await Promise.all(
      [...new Set(recipients)].map(async (userId) => {
        try {
          await this._notifications!.execute({
            userId,
            type: NotificationType.APPOINTMENT_CANCELLATION_REQUESTED,
            title: status === "PENDING_REVIEW" ? "Cancellation needs review" : "Appointment cancelled",
            message: status === "PENDING_REVIEW"
              ? `A patient requested to cancel an appointment at ${appointment.clinicNameSnapshot} with ${appointment.doctorNameSnapshot}.`
              : `An appointment at ${appointment.clinicNameSnapshot} with ${appointment.doctorNameSnapshot} was cancelled.`,
            targetPath: userId === appointment.doctorUserId ? "/doctor/queue" : "/clinic/cancellations",
            eventKey: `appointment:${appointmentId}:cancellation:${status}:${userId}`,
          });
        } catch {
          // Appointment and refund state remain authoritative if notification delivery fails.
        }
      }),
    );
  }
}
