import type { WalletBalanceDTO, WalletFilters, WalletLedgerPageDTO } from "@application/dto/billing/financial-contracts.dto.ts";

export interface IWalletUseCase {
  balance(ownerId: string, ownerType: "PATIENT" | "CLINIC"): Promise<WalletBalanceDTO>;
  ledger(filters: WalletFilters): Promise<WalletLedgerPageDTO>;
  creditRefund(input: { ownerId: string; refundId: string; amountMinor: number }): Promise<void>;
  creditTopup(input: { ownerId: string; topupId: string; amountMinor: number }): Promise<void>;
  debitBooking(input: { ownerId: string; bookingId: string; amountMinor: number }): Promise<void>;
  reverseBookingDebit(input: { ownerId: string; bookingId: string; amountMinor: number }): Promise<void>;
}
