import type { RefundDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import type { RequestRefundInput } from "@application/interfaces/use-cases/refund/refund-use-cases.dto.ts";
export interface IRequestRefundUseCase {
  execute(input: RequestRefundInput): Promise<RefundDTO>;
}
