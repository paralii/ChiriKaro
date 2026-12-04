import type { RefundDTO } from "@application/dto/billing/financial-contracts.dto.ts";
export interface IIssueRefundUseCase {
  execute(id: string, clinicId: string): Promise<RefundDTO>;
}
