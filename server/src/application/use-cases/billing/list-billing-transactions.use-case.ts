import type { IBillingRepository } from "@application/interfaces/repositories/IBillingRepository.ts";
import type { IListBillingTransactionsUseCase } from "@application/interfaces/use-cases/billing/IListBillingTransactionsUseCase.ts";
import type {
  BillingFilters,
  BillingScope,
  PageDTO,
  TransactionDTO,
} from "@application/dto/billing/billing.dto.ts";
import { validateBillingFilters } from "./billing.validation.ts";

export class ListBillingTransactionsUseCase implements IListBillingTransactionsUseCase {
  constructor(
    private readonly repository: Pick<IBillingRepository, "listTransactions">,
  ) {}
  execute(
    scope: BillingScope,
    filters: BillingFilters,
  ): Promise<PageDTO<TransactionDTO>> {
    validateBillingFilters(filters);
    return this.repository.listTransactions(scope, filters);
  }
}
