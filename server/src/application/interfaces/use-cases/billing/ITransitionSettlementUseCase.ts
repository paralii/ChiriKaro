import type { SettlementDTO } from "@application/dto/billing/billing.dto.ts";
import type { SettlementStatus } from "@domain/enum/settlement-status.enum.ts";

export interface ITransitionSettlementUseCase {
  execute(input: {
    id: string;
    actorId: string;
    status: Exclude<SettlementStatus, "PENDING">;
    externalPayoutReference: string | null;
    failureReason: string | null;
  }): Promise<SettlementDTO>;
}
