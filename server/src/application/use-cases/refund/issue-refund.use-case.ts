import type { IRefundRepository } from "@application/interfaces/repositories/IRefundRepository.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { IWalletUseCase } from "@application/interfaces/use-cases/wallet/IWalletUseCase.ts";
import type { IIssueRefundUseCase } from "@application/interfaces/use-cases/refund/IIssueRefundUseCase.ts";
import type { IGetRefundUseCase } from "@application/interfaces/use-cases/refund/IGetRefundUseCase.ts";
import type { RefundDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import { RefundDestination } from "@domain/enum/refund-destination.enum.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@shared/errors/index.ts";
import { RefundNotificationService } from "@application/services/refund-notification.service.ts";
const objectId = (value: string) => /^[a-f\d]{24}$/i.test(value);

export class IssueRefundUseCase implements IIssueRefundUseCase {
  constructor(
    private readonly repository: IRefundRepository,
    private readonly gateway: IPaymentGateway,
    private readonly notifications: RefundNotificationService,
    private readonly wallet: IWalletUseCase,
    private readonly getRefund: IGetRefundUseCase,
  ) {}

  async execute(id: string, clinicId: string): Promise<RefundDTO> {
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
        return this.getRefund.execute(id, { clinicId });
      return this.completeWalletRefund(current);
    }
    const providerPaymentId = await this.repository.getProviderPaymentId(
      current.paymentId,
    );
    if (!providerPaymentId)
      throw new ConflictError("Provider payment reference is unavailable");
    if (!(await this.repository.claimForIssue(id, clinicId)))
      return this.getRefund.execute(id, { clinicId });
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
        await this.notifications.send(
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
        await this.notifications.send(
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
      return pending ?? this.getRefund.execute(id, { clinicId });
    } catch {
      // Provider acceptance may have happened before a transport failure. Leave PROCESSING for reconciliation.
      return this.getRefund.execute(id, { clinicId });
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
    await this.notifications.send(
      saved.patientId,
      NotificationType.REFUND_SUCCEEDED,
      "Refund credited",
      "Your refund has been added to your ChiriKaro wallet.",
      `/patient/appointments/${saved.appointmentId}`,
      `refund:${saved.refundId}:succeeded`,
    );
    return saved;
  }
}
