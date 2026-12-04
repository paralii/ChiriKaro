import type { IRefundRepository } from "@application/interfaces/repositories/IRefundRepository.ts";
import type { IRetryRefundUseCase } from "@application/interfaces/use-cases/refund/IRetryRefundUseCase.ts";
import type { IGetRefundUseCase } from "@application/interfaces/use-cases/refund/IGetRefundUseCase.ts";
import type { IIssueRefundUseCase } from "@application/interfaces/use-cases/refund/IIssueRefundUseCase.ts";
import type { RefundDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@shared/errors/index.ts";
const objectId = (value: string) => /^[a-f\d]{24}$/i.test(value);

export class RetryRefundUseCase implements IRetryRefundUseCase {
  constructor(
    private readonly repository: IRefundRepository,
    private readonly getRefund: IGetRefundUseCase,
    private readonly issueRefund: IIssueRefundUseCase,
  ) {}

  async execute(id: string, clinicId: string): Promise<RefundDTO> {
    if (!objectId(id) || !objectId(clinicId))
      throw new BadRequestError("Refund or clinic ID is invalid");
    const current = await this.repository.getById(id, { clinicId });
    if (!current) throw new NotFoundError("Refund");
    if (current.status !== RefundStatus.FAILED)
      throw new ConflictError("Only failed refunds can be retried");
    if (!(await this.repository.reopenFailed(id, clinicId)))
      return this.getRefund.execute(id, { clinicId });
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
    return this.issueRefund.execute(id, clinicId);
  }
}
