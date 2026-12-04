import type { IAppointmentRepository } from "@application/interfaces/repositories/IAppointmentRepository.ts";
import type { IClinicCancellationUseCase } from "@application/interfaces/use-cases/IClinicCancellationUseCase.ts";
import type { ClinicCancellationDTO } from "@application/dto/patient/appointment.dto.ts";
import type { IWalletUseCase } from "@application/interfaces/use-cases/wallet/IWalletUseCase.ts";
import type { INotificationUseCase } from "@application/interfaces/use-cases/INotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import { BadRequestError, ConflictError } from "@shared/errors/index.ts";

const validId = (id: string) => /^[a-f\d]{24}$/i.test(id);

export class ClinicCancellationUseCase implements IClinicCancellationUseCase {
  constructor(private readonly appointments: IAppointmentRepository, private readonly wallet: IWalletUseCase, private readonly notifications?: INotificationUseCase) {}

  async list(clinicId: string): Promise<ClinicCancellationDTO[]> {
    if (!validId(clinicId)) throw new BadRequestError("Clinic ID is invalid");
    return this.appointments.listPendingCancellations(clinicId);
  }

  async review(input: { appointmentId: string; clinicId: string; actorId: string; status: "APPROVED" | "REJECTED"; reason?: string }): Promise<ClinicCancellationDTO> {
    if (![input.appointmentId, input.clinicId, input.actorId].every(validId)) throw new BadRequestError("Appointment, clinic, or reviewer ID is invalid");
    const reason = input.reason?.trim();
    if (input.status === "REJECTED" && !reason) throw new BadRequestError("A reason is required when rejecting a cancellation");
    if ((reason?.length ?? 0) > 1000) throw new BadRequestError("Review reason cannot exceed 1000 characters");
    const appointment = await this.appointments.reviewCancellation({ ...input, ...(reason ? { reason } : {}) });
    if (!appointment?.cancellationRequest) throw new ConflictError("Cancellation request is no longer pending review");
    if (appointment.cancellationRequest.status !== input.status) throw new ConflictError("Cancellation request was already reviewed with a different decision");
    if (input.status === "APPROVED" && appointment.cancellationRequest.refundAmountMinor > 0 && await this.appointments.hasSuccessfulPayment(appointment.id, appointment.patientUserId) === false) throw new ConflictError("The cancellation is approved but payment needs reconciliation before wallet credit");
    if (input.status === "APPROVED") {
      await this.appointments.releaseSlot({ clinicId: appointment.clinicId, doctorUserId: appointment.doctorUserId, localDate: appointment.slot.localDate, patientUserId: appointment.patientUserId, appointmentId: appointment.id, startsAt: appointment.slot.startsAt, endsAt: appointment.slot.endsAt, holdExpiresAt: appointment.holdExpiresAt });
      if (appointment.cancellationRequest.refundAmountMinor > 0) await this.wallet.creditRefund({ ownerId: appointment.patientUserId, refundId: appointment.id, amountMinor: appointment.cancellationRequest.refundAmountMinor });
    }
    try { await this.notifications?.create({ userId: appointment.patientUserId, type: input.status === "APPROVED" ? NotificationType.APPOINTMENT_CANCELLATION_APPROVED : NotificationType.APPOINTMENT_CANCELLATION_REJECTED, title: input.status === "APPROVED" ? "Cancellation approved" : "Cancellation declined", message: input.status === "APPROVED" ? appointment.cancellationRequest.refundAmountMinor > 0 ? "Your clinic approved the cancellation and credited the fee to your wallet." : "Your clinic approved the cancellation." : `Your clinic declined the cancellation. ${input.reason?.trim() ?? "The appointment remains confirmed."}`, targetPath: `/patient/appointments/${appointment.id}`, eventKey: `appointment:${appointment.id}:cancellation:${input.status}` }); } catch { /* Do not roll back a clinic decision for notification storage failure. */ }
    return { appointmentId: appointment.id, patientId: appointment.patientUserId, clinicId: appointment.clinicId, clinicName: appointment.clinicNameSnapshot, doctorName: appointment.doctorNameSnapshot, startsAt: appointment.slot.startsAt, localDate: appointment.slot.localDate, localStartTime: appointment.slot.localStartTime, amountMinor: appointment.cancellationRequest.refundAmountMinor, currency: appointment.feeSnapshot.currency, reason: appointment.cancellationRequest.reason, requestedAt: appointment.cancellationRequest.requestedAt, status: appointment.cancellationRequest.status };
  }
}
