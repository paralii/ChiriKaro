import type { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import type { RefundDestination } from "@domain/enum/refund-destination.enum.ts";
import type {
  WalletEntryStatus,
  WalletEntryType,
} from "@domain/enum/wallet-entry-type.enum.ts";
import type { PageDTO } from "@application/dto/billing/billing.dto.ts";

export interface MoneyDTO {
  amountMinor: number;
  currency: "INR";
}

export interface RefundDTO {
  refundId: string;
  paymentId: string;
  appointmentId: string;
  patientId: string;
  amountMinor: number;
  currency: "INR";
  status: RefundStatus;
  destination: RefundDestination;
  reason: string;
  providerRefundId: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  processedAt: string | null;
}

export interface RefundFilters {
  page: number;
  limit: number;
  status: RefundStatus | null;
  patientId: string | null;
  clinicId: string | null;
}

export type RefundPageDTO = PageDTO<RefundDTO>;

export interface WalletBalanceDTO {
  ownerId: string;
  ownerType: "PATIENT" | "CLINIC";
  currency: "INR";
  availableMinor: number;
  pendingMinor: number;
  asOf: string;
}

export type WalletOwnerType = "PATIENT" | "CLINIC";
export interface WalletListFilters {
  page: number;
  limit: number;
  ownerType: WalletOwnerType | null;
}
export type WalletListDTO = PageDTO<WalletBalanceDTO>;

export interface WalletFilters {
  page: number;
  limit: number;
  ownerId: string;
  ownerType: "PATIENT" | "CLINIC";
}

export interface WalletLedgerEntryDTO {
  entryId: string;
  walletId: string;
  type: WalletEntryType;
  status: WalletEntryStatus;
  amountMinor: number;
  currency: "INR";
  sourceType: "PAYMENT" | "REFUND" | "ADJUSTMENT" | "REVERSAL";
  sourceId: string;
  idempotencyKey: string;
  description: string;
  createdAt: string;
}

export type WalletLedgerPageDTO = PageDTO<WalletLedgerEntryDTO>;
