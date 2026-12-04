import type { IRefundRepository } from "@application/interfaces/repositories/IRefundRepository.ts";
import type { IRefundUseCase } from "@application/interfaces/use-cases/refund/IRefundUseCase.ts";
import type {
  RefundDTO,
  RefundFilters,
  RefundPageDTO,
} from "@application/dto/billing/financial-contracts.dto.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import { RefundDestination } from "@domain/enum/refund-destination.enum.ts";
import type { IWalletUseCase } from "@application/interfaces/use-cases/wallet/IWalletUseCase.ts";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@shared/errors/index.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";

const objectId = (value: string) => /^[a-f\d]{24}$/i.test(value);

export class RefundUseCase implements IRefundUseCase {
  constructor(
    private readonly repository: IRefundRepository,
    private readonly gateway: IPaymentGateway,
    private readonly notifications?: ICreateNotificationUseCase,
    private readonly wallet?: IWalletUseCase,
  ) {}
  list(filters: RefundFilters): Promise<RefundPageDTO> {
    if (
      !Number.isSafeInteger(filters.page) ||
      filters.page < 1 ||
      !Number.isSafeInteger(filters.limit) ||
      filters.limit < 1 ||
      filters.limit > 100
    )
      throw new BadRequestError(
        "Page must be positive and limit must be between 1 and 100",
      );
    if (filters.patientId && !objectId(filters.patientId))
      throw new BadRequestError("Patient ID is invalid");
    return this.repository.list(filters);
  }
  async get(
    id: string,
    scope: { patientId?: string; clinicId?: string } = {},
  ): Promise<RefundDTO> {
    if (
      !objectId(id) ||
      (scope.patientId && !objectId(scope.patientId)) ||
      (scope.clinicId && !objectId(scope.clinicId))
    )
      throw new BadRequestError("Refund, patient, or clinic ID is invalid");
    const result = await this.repository.getById(id, scope);
    if (!result) throw new NotFoundError("Refund");
    return result;
  }
  async request(input: {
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
    await this.notify(
      refund.patientId,
      NotificationType.REFUND_REQUESTED,
      "Refund request received",
      "Your refund request has been sent for clinic review.",
      `/patient/appointments/${refund.appointmentId}`,
      `refund:${refund.refundId}:requested`,
    );
    return refund;
  }
  async review(input: {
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
    await this.notify(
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
  async issue(id: string, clinicId: string): Promise<RefundDTO> {
    if (!objectId(id)) throw new BadRequestError("Refund ID is invalid");
    if (!objectId(clinicId)) throw new BadRequestError("Clinic ID is invalid");
    const current = await this.repository.getById(id, { clinicId });
    if (!current) throw new NotFoundError("Refund");
    if (current.status === RefundStatus.PROCESSING) {
      if (current.destination === RefundDestination.PATIENT_WALLET)
        return this.completeWalletRefund(current);
      return current;
    }
    if (current.status !== RefundStatus.APPROVED)
      throw new ConflictError("Only approved refunds can be issued");
    if (current.destination === RefundDestination.PATIENT_WALLET) {
      if (!(await this.repository.claimForIssue(id, clinicId)))
        return this.get(id, { clinicId });
      return this.completeWalletRefund(current);
    }
    const providerPaymentId = await this.repository.getProviderPaymentId(
      current.paymentId,
    );
    if (!providerPaymentId)
      throw new ConflictError("Provider payment reference is unavailable");
    if (!(await this.repository.claimForIssue(id, clinicId)))
      return this.get(id, { clinicId });
    try {
      const result = await this.gateway.createRefund(
        providerPaymentId,
        current.amountMinor,
        current.refundId,
      );
      if (result.status === "processed") {
        const saved = await this.repository.recordProviderOutcome({
          id,
          status: RefundStatus.SUCCEEDED,
          providerRefundId: result.id,
        });
        if (!saved)
          throw new ConflictError("Refund outcome could not be recorded");
        await this.notify(
          saved.patientId,
          NotificationType.REFUND_SUCCEEDED,
          "Refund processed",
          "Your refund has been processed to the original payment method.",
          `/patient/appointments/${saved.appointmentId}`,
          `refund:${saved.refundId}:succeeded`,
        );
        return saved;
      }
      if (result.status === "failed") {
        const saved = await this.repository.recordProviderOutcome({
          id,
          status: RefundStatus.FAILED,
          providerRefundId: result.id,
          failureCode: "PROVIDER_REPORTED_FAILED",
        });
        if (!saved)
          throw new ConflictError("Refund outcome could not be recorded");
        await this.notify(
          saved.patientId,
          NotificationType.REFUND_FAILED,
          "Refund failed",
          "The payment provider could not process your refund. The clinic can review it again.",
          `/patient/appointments/${saved.appointmentId}`,
          `refund:${saved.refundId}:failed`,
        );
        return saved;
      }
      // Persist the provider refund ID while it is pending so a later webhook can reconcile it.
      const pending = await this.repository.recordProviderOutcome({
        id,
        status: RefundStatus.PROCESSING,
        providerRefundId: result.id,
      });
      return pending ?? this.get(id, { clinicId });
    } catch {
      // Provider acceptance may have happened before a transport failure. Leave PROCESSING for reconciliation.
      return this.get(id, { clinicId });
    }
  }

  private async completeWalletRefund(refund: RefundDTO): Promise<RefundDTO> {
    if (!this.wallet)
      throw new ConflictError("Wallet credit service is unavailable");
    await this.wallet.creditRefund({
      ownerId: refund.patientId,
      refundId: refund.refundId,
      amountMinor: refund.amountMinor,
    });
    const saved = await this.repository.recordProviderOutcome({
      id: refund.refundId,
      status: RefundStatus.SUCCEEDED,
    });
    if (!saved)
      throw new ConflictError("Wallet refund outcome could not be recorded");
    await this.notify(
      saved.patientId,
      NotificationType.REFUND_SUCCEEDED,
      "Refund credited",
      "Your refund has been added to your ChiriKaro wallet.",
      `/patient/appointments/${saved.appointmentId}`,
      `refund:${saved.refundId}:succeeded`,
    );
    return saved;
  }

  async retry(id: string, clinicId: string): Promise<RefundDTO> {
    if (!objectId(id) || !objectId(clinicId))
      throw new BadRequestError("Refund or clinic ID is invalid");
    const current = await this.repository.getById(id, { clinicId });
    if (!current) throw new NotFoundError("Refund");
    if (current.status !== RefundStatus.FAILED)
      throw new ConflictError("Only failed refunds can be retried");
    if (!(await this.repository.reopenFailed(id, clinicId)))
      return this.get(id, { clinicId });
    const reservation = await this.repository.reserveFailedRefundRetry(
      current.paymentId,
      current.amountMinor,
    );
    if (!reservation) {
      await this.repository.resetRetry(id, clinicId);
      throw new ConflictError("Payment is no longer eligible for a retry");
    }
    if (!reservation.providerPaymentId) {
      await this.repository.releaseFailedRefundRetry(
        current.paymentId,
        current.amountMinor,
      );
      await this.repository.resetRetry(id, clinicId);
      throw new ConflictError("Payment is no longer eligible for a retry");
    }
    return this.issue(id, clinicId);
  }

  private async notify(
    userId: string,
    type: NotificationType,
    title: string,
    message: string,
    targetPath: string,
    eventKey: string,
  ): Promise<void> {
    if (!this.notifications) return;
    try {
      await this.notifications.execute({
        userId,
        type,
        title,
        message,
        targetPath,
        eventKey,
      });
    } catch {
      /* Notification delivery must not roll back or obscure the financial operation. */
    }
  }

  async handleWebhook(rawBody: Buffer, signature: string): Promise<void> {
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
        await this.notify(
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
        await this.notify(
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
