import type { IAppointmentRepository } from "@application/interfaces/repositories/IAppointmentRepository.ts";
import type { IReviewClinicCancellationUseCase } from "@application/interfaces/use-cases/clinic/IReviewClinicCancellationUseCase.ts";
import type { ClinicCancellationDTO } from "@application/dto/patient/appointment.dto.ts";
import type { ICreditWalletRefundUseCase } from "@application/interfaces/use-cases/wallet/ICreditWalletRefundUseCase.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import { ConflictError } from "@shared/errors/index.ts";
import { validateCancellationReview } from "./clinic-cancellation.validation.ts";

export class ReviewClinicCancellationUseCase implements IReviewClinicCancellationUseCase {
  constructor(
    private readonly appointments: IAppointmentRepository,
    private readonly creditWalletRefund: ICreditWalletRefundUseCase,
    private readonly notifications?: ICreateNotificationUseCase,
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
    if (appointment.cancellationRequest.status !== input.status)
      throw new ConflictError(
        "Cancellation request was already reviewed with a different decision",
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
