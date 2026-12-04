export interface WalletTopupOrderDTO {
  topupId: string;
  amountMinor: number;
  currency: "INR";
  orderId: string;
  keyId: string;
  mode: "MOCK" | "RAZORPAY";
}

export interface WalletTopupDTO {
  topupId: string;
  amountMinor: number;
  currency: "INR";
  status: "PENDING" | "SUCCEEDED" | "FAILED";
  createdAt: string;
}

export interface CreateWalletTopupOrderInput {
  patientId: string;
  amountMinor: number;
  idempotencyKey: string;
}

export interface VerifyWalletTopupInput {
  topupId: string;
  patientId: string;
  orderId: unknown;
  paymentId: unknown;
  signature: unknown;
}

export interface ConfirmTestWalletTopupInput {
  topupId: string;
  patientId: string;
}
import type { IWalletTopupDocument } from "@infrastructure/database/mongodb/models/WalletTopupModel.ts";

export const toWalletTopupDTO = (
  row: IWalletTopupDocument,
): WalletTopupDTO => ({
  topupId: row._id.toString(),
  amountMinor: row.amountMinor,
  currency: row.currency,
  status: row.status,
  createdAt: row.createdAt.toISOString(),
});
