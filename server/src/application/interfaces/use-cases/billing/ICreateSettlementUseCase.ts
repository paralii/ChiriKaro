import type { SettlementDTO } from "@application/dto/billing/billing.dto.ts";

export interface ICreateSettlementUseCase {
  execute(input: {
    clinicId: string;
    paymentIds: string[];
    createdBy: string;
    note: string | null;
  }): Promise<SettlementDTO>;
}
