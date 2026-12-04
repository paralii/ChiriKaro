import type { IBillingRepository } from "@application/interfaces/repositories/IBillingRepository.ts";
import type { ICreateSettlementUseCase } from "@application/interfaces/use-cases/billing/ICreateSettlementUseCase.ts";
import type { SettlementDTO } from "@application/dto/billing/billing.dto.ts";
import { validateSettlementInput } from "./billing.validation.ts";

export class CreateSettlementUseCase implements ICreateSettlementUseCase {
  constructor(
    private readonly repository: Pick<IBillingRepository, "createSettlement">,
  ) {}
  execute(input: {
    clinicId: string;
    paymentIds: string[];
    createdBy: string;
    note: string | null;
  }): Promise<SettlementDTO> {
    validateSettlementInput(input);
    return this.repository.createSettlement(input);
  }
}
