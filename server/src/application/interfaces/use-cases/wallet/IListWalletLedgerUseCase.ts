import type {
  WalletFilters,
  WalletLedgerPageDTO,
} from "@application/dto/billing/financial-contracts.dto.ts";
export interface IListWalletLedgerUseCase {
  execute(filters: WalletFilters): Promise<WalletLedgerPageDTO>;
}
