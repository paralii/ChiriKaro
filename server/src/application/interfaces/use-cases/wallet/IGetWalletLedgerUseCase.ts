import type {
  WalletFilters,
  WalletLedgerPageDTO,
} from "@application/dto/billing/financial-contracts.dto.ts";
export interface IGetWalletLedgerUseCase {
  execute(filters: WalletFilters): Promise<WalletLedgerPageDTO>;
}
