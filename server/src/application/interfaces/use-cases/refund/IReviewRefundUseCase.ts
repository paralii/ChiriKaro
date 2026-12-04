import type { RefundDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import type { ReviewRefundInput } from "@application/interfaces/use-cases/refund/refund-use-cases.dto.ts";
export interface IReviewRefundUseCase {
  execute(input: ReviewRefundInput): Promise<RefundDTO>;
}
