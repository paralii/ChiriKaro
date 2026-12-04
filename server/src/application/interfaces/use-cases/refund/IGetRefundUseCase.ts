import type { RefundDTO } from "@application/dto/billing/financial-contracts.dto.ts";
export interface IGetRefundUseCase {
  execute(
    id: string,
    scope?: { patientId?: string; clinicId?: string },
  ): Promise<RefundDTO>;
}
