import type { IBillingRepository } from "@application/interfaces/repositories/IBillingRepository.ts";
import type { ITransitionSettlementUseCase } from "@application/interfaces/use-cases/billing/ITransitionSettlementUseCase.ts";
import type { SettlementDTO } from "@application/dto/billing/billing.dto.ts";
import type { SettlementStatus } from "@domain/enum/settlement-status.enum.ts";
import { NotFoundError } from "@shared/errors/index.ts";
import { validateSettlementTransition } from "./billing.validation.ts";

export class TransitionSettlementUseCase implements ITransitionSettlementUseCase {
  constructor(
    private readonly repository: Pick<
      IBillingRepository,
      "transitionSettlement"
    >,
  ) {}
  async execute(input: {
    id: string;
    actorId: string;
    status: Exclude<SettlementStatus, "PENDING">;
    externalPayoutReference: string | null;
    failureReason: string | null;
  }): Promise<SettlementDTO> {
    validateSettlementTransition(input);
    const result = await this.repository.transitionSettlement(input);
    if (!result) throw new NotFoundError("Pending settlement");
    return result;
  }
}
