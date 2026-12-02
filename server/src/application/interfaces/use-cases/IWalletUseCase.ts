import type { WalletBalanceDTO, WalletFilters, WalletLedgerPageDTO } from "@application/dto/billing/financial-contracts.dto.ts";

export interface IWalletUseCase {
  balance(ownerId: string, ownerType: "PATIENT" | "CLINIC"): Promise<WalletBalanceDTO>;
  ledger(filters: WalletFilters): Promise<WalletLedgerPageDTO>;
}
