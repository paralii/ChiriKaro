import type {
  BillingFilters,
  BillingScope,
  PageDTO,
  TransactionDTO,
} from "@application/dto/billing/billing.dto.ts";

export interface IListBillingTransactionsUseCase {
  execute(
    scope: BillingScope,
    filters: BillingFilters,
  ): Promise<PageDTO<TransactionDTO>>;
}
