import type { IBillingRepository } from "@application/interfaces/repositories/IBillingRepository.ts";
import type { IListSettlementsUseCase } from "@application/interfaces/use-cases/billing/IListSettlementsUseCase.ts";
import type {
  PageDTO,
  SettlementDTO,
  SettlementFilters,
} from "@application/dto/billing/billing.dto.ts";
import { validateSettlementFilters } from "./billing.validation.ts";

export class ListSettlementsUseCase implements IListSettlementsUseCase {
  constructor(
    private readonly repository: Pick<IBillingRepository, "listSettlements">,
  ) {}
  execute(filters: SettlementFilters): Promise<PageDTO<SettlementDTO>> {
    validateSettlementFilters(filters);
    return this.repository.listSettlements(filters);
  }
}
