import type { SettlementDTO } from "@application/dto/billing/billing.dto.ts";

export interface IGetSettlementUseCase {
  execute(id: string, clinicId?: string): Promise<SettlementDTO>;
}
