import type { WalletBalanceDTO, WalletLedgerPageDTO } from "@application/dto/billing/financial-contracts.dto.ts";

export interface IWalletRepository {
  balance(ownerId: string, ownerType: "PATIENT" | "CLINIC"): Promise<WalletBalanceDTO>;
  ledger(input: { ownerId: string; ownerType: "PATIENT" | "CLINIC"; page: number; limit: number }): Promise<WalletLedgerPageDTO>;
}
