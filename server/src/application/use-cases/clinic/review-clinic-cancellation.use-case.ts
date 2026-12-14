import type { IAppointmentRepository } from "@application/interfaces/repositories/IAppointmentRepository.ts";
import type { IReviewClinicCancellationUseCase } from "@application/interfaces/use-cases/clinic/IReviewClinicCancellationUseCase.ts";
import type { ClinicCancellationDTO } from "@application/dto/patient/appointment.dto.ts";
import type { ICreditWalletRefundUseCase } from "@application/interfaces/use-cases/wallet/ICreditWalletRefundUseCase.ts";
import type { IQueueRepository } from "@application/interfaces/repositories/IQueueRepository.ts";
import { QueueEntryStatus } from "@domain/enum/queue-entry-status.enum.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import { ConflictError } from "@shared/errors/index.ts";
import { validateCancellationReview } from "./clinic-cancellation.validation.ts";

export class ReviewClinicCancellationUseCase implements IReviewClinicCancellationUseCase {
  constructor(
    private readonly appointments: IAppointmentRepository,
    private readonly creditWalletRefund: ICreditWalletRefundUseCase,
    private readonly notifications?: ICreateNotificationUseCase,
    private readonly queue?: IQueueRepository,
  ) {}

  async execute(input: {
    appointmentId: string;
    clinicId: string;
    actorId: string;
    status: "APPROVED" | "REJECTED";
    reason?: string;
  }): Promise<ClinicCancellationDTO> {
    const reason = validateCancellationReview(input);
    const appointment = await this.appointments.reviewCancellation({
      ...input,
      ...(reason ? { reason } : {}),
    });
    if (!appointment?.cancellationRequest)
      throw new ConflictError(
        "Cancellation request is no longer pending review",
      );
    const recordedStatus = appointment.cancellationRequest.status;
    if (!recordedStatus)
      throw new ConflictError(
        "Cancellation request has no recorded review status. Refresh the appointment and contact support if it remains in the clinic queue.",
      );
    if (recordedStatus === "PENDING_REVIEW")
      throw new ConflictError(
        "Cancellation request is still pending. Refresh the clinic queue and try again.",
      );
    if (recordedStatus !== input.status)
      throw new ConflictError(
        `Cancellation request was already ${recordedStatus.toLowerCase().replaceAll("_", " ")}.`,
      );
    if (
      input.status === "APPROVED" &&
      appointment.cancellationRequest.refundAmountMinor > 0 &&
      (await this.appointments.hasSuccessfulPayment(
        appointment.id,
        appointment.patientUserId,
      )) === false
    )
      throw new ConflictError(
        "The cancellation is approved but payment needs reconciliation before wallet credit",
      );
    if (input.status === "APPROVED") {
      const queueEntry = await this.queue?.findByAppointmentId(appointment.id);
      if (
        queueEntry &&
        [QueueEntryStatus.WAITING, QueueEntryStatus.SKIPPED].includes(
          queueEntry.status,
        )
      ) {
        await this.queue?.transitionStatusForClinic({
          queueEntryId: queueEntry.id,
          clinicId: appointment.clinicId,
          expectedStatus: queueEntry.status,
          nextStatus: QueueEntryStatus.CANCELLED,
          actorUserId: input.actorId,
          actorRole: "CLINIC_ADMIN",
          changedAt: new Date(),
        });
      }
      await this.appointments.releaseSlot({
        clinicId: appointment.clinicId,
        doctorUserId: appointment.doctorUserId,
        localDate: appointment.slot.localDate,
        patientUserId: appointment.patientUserId,
        appointmentId: appointment.id,
        startsAt: appointment.slot.startsAt,
        endsAt: appointment.slot.endsAt,
        holdExpiresAt: appointment.holdExpiresAt,
      });
      if (appointment.cancellationRequest.refundAmountMinor > 0)
        await this.creditWalletRefund.execute({
          ownerId: appointment.patientUserId,
          refundId: appointment.id,
          amountMinor: appointment.cancellationRequest.refundAmountMinor,
        });
    }
    try {
      await this.notifications?.execute({
        userId: appointment.patientUserId,
        type:
          input.status === "APPROVED"
            ? NotificationType.APPOINTMENT_CANCELLATION_APPROVED
            : NotificationType.APPOINTMENT_CANCELLATION_REJECTED,
        title:
          input.status === "APPROVED"
            ? "Cancellation approved"
            : "Cancellation declined",
        message:
          input.status === "APPROVED"
            ? appointment.cancellationRequest.refundAmountMinor > 0
              ? "Your clinic approved the cancellation and credited the fee to your wallet."
              : "Your clinic approved the cancellation."
            : `Your clinic declined the cancellation. ${reason ?? "The appointment remains confirmed."}`,
        targetPath: `/patient/appointments/${appointment.id}`,
        eventKey: `appointment:${appointment.id}:cancellation:${input.status}`,
      });
    } catch {
      /* Notification failure must not roll back the clinic decision. */
    }
    return {
      appointmentId: appointment.id,
      patientId: appointment.patientUserId,
      clinicId: appointment.clinicId,
      clinicName: appointment.clinicNameSnapshot,
      doctorName: appointment.doctorNameSnapshot,
      startsAt: appointment.slot.startsAt,
      localDate: appointment.slot.localDate,
      localStartTime: appointment.slot.localStartTime,
      amountMinor: appointment.cancellationRequest.refundAmountMinor,
      currency: appointment.feeSnapshot.currency,
      reason: appointment.cancellationRequest.reason,
      requestedAt: appointment.cancellationRequest.requestedAt,
      status: appointment.cancellationRequest.status,
    };
  }
}
