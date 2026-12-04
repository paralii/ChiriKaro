import type { IBillingRepository } from "@application/interfaces/repositories/IBillingRepository.ts";
import type { IGetSettlementUseCase } from "@application/interfaces/use-cases/billing/IGetSettlementUseCase.ts";
import type { SettlementDTO } from "@application/dto/billing/billing.dto.ts";
import { NotFoundError } from "@shared/errors/index.ts";
import { validateSettlementId } from "./billing.validation.ts";

export class GetSettlementUseCase implements IGetSettlementUseCase {
  constructor(
    private readonly repository: Pick<IBillingRepository, "getSettlement">,
  ) {}
  async execute(id: string, clinicId?: string): Promise<SettlementDTO> {
    validateSettlementId(id);
    const result = await this.repository.getSettlement(id, clinicId);
    if (!result) throw new NotFoundError("Settlement");
    return result;
  }
}
