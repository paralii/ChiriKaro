import type {
  WalletBalanceDTO,
  WalletLedgerPageDTO,
  WalletListDTO,
  WalletListFilters,
} from "@application/dto/billing/financial-contracts.dto.ts";

export interface IWalletRepository {
  list(filters: WalletListFilters): Promise<WalletListDTO>;
  balance(
    ownerId: string,
    ownerType: "PATIENT" | "CLINIC",
  ): Promise<WalletBalanceDTO>;
  ledger(input: {
    ownerId: string;
    ownerType: "PATIENT" | "CLINIC";
    page: number;
    limit: number;
  }): Promise<WalletLedgerPageDTO>;
  creditRefund(input: {
    ownerId: string;
    refundId: string;
    amountMinor: number;
  }): Promise<void>;
  creditTopup(input: {
    ownerId: string;
    topupId: string;
    amountMinor: number;
  }): Promise<void>;
  debitBooking(input: {
    ownerId: string;
    bookingId: string;
    amountMinor: number;
  }): Promise<void>;
  reverseBookingDebit(input: {
    ownerId: string;
    bookingId: string;
    amountMinor: number;
  }): Promise<void>;
}
