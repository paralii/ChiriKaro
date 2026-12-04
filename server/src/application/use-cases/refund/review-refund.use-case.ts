import type { IRefundRepository } from "@application/interfaces/repositories/IRefundRepository.ts";
import type { IReviewRefundUseCase } from "@application/interfaces/use-cases/refund/IReviewRefundUseCase.ts";
import type { RefundDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import { BadRequestError, ConflictError } from "@shared/errors/index.ts";
import { RefundNotificationService } from "@application/services/refund-notification.service.ts";
const objectId = (value: string) => /^[a-f\d]{24}$/i.test(value);

export class ReviewRefundUseCase implements IReviewRefundUseCase {
  constructor(
    private readonly repository: IRefundRepository,
    private readonly notifications: RefundNotificationService,
  ) {}

  async execute(input: {
    id: string;
    actorId: string;
    clinicId: string;
    status: RefundStatus.REJECTED | RefundStatus.APPROVED;
  }): Promise<RefundDTO> {
    if (
      !objectId(input.id) ||
      !objectId(input.actorId) ||
      !objectId(input.clinicId)
    )
      throw new BadRequestError("Refund, reviewer, or clinic ID is invalid");
    const result = await this.repository.review(input);
    if (!result) throw new ConflictError("Refund is no longer pending review");
    const approved = input.status === RefundStatus.APPROVED;
    await this.notifications.send(
      result.patientId,
      approved
        ? NotificationType.REFUND_APPROVED
        : NotificationType.REFUND_REJECTED,
      approved ? "Refund approved" : "Refund declined",
      approved
        ? "Your clinic approved the refund. It will be processed shortly."
        : "Your clinic declined the refund request.",
      `/patient/appointments/${result.appointmentId}`,
      `refund:${result.refundId}:${input.status.toLowerCase()}`,
    );
    return result;
  }
}
