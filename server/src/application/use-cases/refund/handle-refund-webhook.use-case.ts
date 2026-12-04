import type { IRefundRepository } from "@application/interfaces/repositories/IRefundRepository.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { IHandleRefundWebhookUseCase } from "@application/interfaces/use-cases/refund/IHandleRefundWebhookUseCase.ts";
import { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import { BadRequestError } from "@shared/errors/index.ts";
import { RefundNotificationService } from "@application/services/refund-notification.service.ts";

export class HandleRefundWebhookUseCase implements IHandleRefundWebhookUseCase {
  constructor(
    private readonly repository: IRefundRepository,
    private readonly gateway: IPaymentGateway,
    private readonly notifications: RefundNotificationService,
  ) {}

  async execute(rawBody: Buffer, signature: string): Promise<void> {
    if (!this.gateway.verifyWebhookSignature(rawBody, signature))
      throw new BadRequestError("Webhook signature is invalid");
    let event: {
      event?: string;
      payload?: {
        refund?: {
          entity?: { id?: string; status?: string; error_code?: string };
        };
      };
    };
    try {
      event = JSON.parse(rawBody.toString("utf8")) as typeof event;
    } catch {
      throw new BadRequestError("Webhook payload is invalid");
    }
    const refund = event.payload?.refund?.entity;
    if (!refund?.id) return;
    if (event.event === "refund.processed" || refund.status === "processed") {
      const result = await this.repository.recordWebhookOutcome({
        providerRefundId: refund.id,
        status: RefundStatus.SUCCEEDED,
      });
      if (result)
        await this.notifications.send(
          result.patientId,
          NotificationType.REFUND_SUCCEEDED,
          "Refund processed",
          "Your refund has been processed to the original payment method.",
          `/patient/appointments/${result.appointmentId}`,
          `refund:${result.refundId}:succeeded`,
        );
    } else if (event.event === "refund.failed" || refund.status === "failed") {
      const result = await this.repository.recordWebhookOutcome({
        providerRefundId: refund.id,
        status: RefundStatus.FAILED,
        ...(refund.error_code ? { failureCode: refund.error_code } : {}),
      });
      if (result)
        await this.notifications.send(
          result.patientId,
          NotificationType.REFUND_FAILED,
          "Refund failed",
          "The payment provider could not process your refund. The clinic can review it again.",
          `/patient/appointments/${result.appointmentId}`,
          `refund:${result.refundId}:failed`,
        );
    }
  }
}
