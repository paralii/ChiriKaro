import type { RefundDTO } from "@application/dto/billing/financial-contracts.dto.ts";
export interface IRetryRefundUseCase {
  execute(id: string, clinicId: string): Promise<RefundDTO>;
}
