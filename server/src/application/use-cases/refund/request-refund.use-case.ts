import type { IRefundRepository } from "@application/interfaces/repositories/IRefundRepository.ts";
import type { IRequestRefundUseCase } from "@application/interfaces/use-cases/refund/IRequestRefundUseCase.ts";
import type { RefundDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import { RefundDestination } from "@domain/enum/refund-destination.enum.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import { BadRequestError } from "@shared/errors/index.ts";
import { RefundNotificationService } from "@application/services/refund-notification.service.ts";
const objectId = (value: string) => /^[a-f\d]{24}$/i.test(value);

export class RequestRefundUseCase implements IRequestRefundUseCase {
  constructor(
    private readonly repository: IRefundRepository,
    private readonly notifications: RefundNotificationService,
  ) {}

  async execute(input: {
    appointmentId: string;
    patientId: string;
    idempotencyKey: string;
    reason: string;
    destination: RefundDestination;
  }): Promise<RefundDTO> {
    if (!objectId(input.appointmentId) || !objectId(input.patientId))
      throw new BadRequestError("Appointment or patient ID is invalid");
    if (!Object.values(RefundDestination).includes(input.destination))
      throw new BadRequestError("Refund destination is invalid");
    if (!input.idempotencyKey.trim() || input.idempotencyKey.length > 128)
      throw new BadRequestError(
        "Idempotency key must be between 1 and 128 characters",
      );
    const reason = input.reason.trim();
    if (!reason || reason.length > 1000)
      throw new BadRequestError(
        "Refund reason must be between 1 and 1000 characters",
      );
    const refund = await this.repository.request({
      ...input,
      idempotencyKey: input.idempotencyKey.trim(),
      reason,
    });
    await this.notifications.send(
      refund.patientId,
      NotificationType.REFUND_REQUESTED,
      "Refund request received",
      "Your refund request has been sent for clinic review.",
      `/patient/appointments/${refund.appointmentId}`,
      `refund:${refund.refundId}:requested`,
    );
    return refund;
  }
}
