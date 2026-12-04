import { Document, model, Schema, Types } from "mongoose";
import {
  WalletEntryStatus,
  WalletEntryType,
} from "@domain/enum/wallet-entry-type.enum.ts";

export interface IWalletLedgerEntryDocument extends Document {
  _id: Types.ObjectId;
  walletId: Types.ObjectId;
  ownerId: Types.ObjectId;
  ownerType: "PATIENT" | "CLINIC";
  type: WalletEntryType;
  status: WalletEntryStatus;
  amountMinor: number;
  currency: "INR";
  sourceType: "PAYMENT" | "REFUND" | "ADJUSTMENT" | "REVERSAL";
  sourceId: string;
  idempotencyKey: string;
  description: string;
  actorId: Types.ObjectId | null;
  createdAt: Date;
}

const schema = new Schema<IWalletLedgerEntryDocument>(
  {
    walletId: {
      type: Schema.Types.ObjectId,
      ref: "Wallet",
      required: true,
      immutable: true,
    },
    ownerId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    ownerType: {
      type: String,
      required: true,
      enum: ["PATIENT", "CLINIC"],
      immutable: true,
    },
    type: {
      type: String,
      required: true,
      enum: Object.values(WalletEntryType),
      immutable: true,
    },
    status: {
      type: String,
      required: true,
      enum: Object.values(WalletEntryStatus),
      default: WalletEntryStatus.POSTED,
      immutable: true,
    },
    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
      immutable: true,
    },
    currency: {
      type: String,
      required: true,
      enum: ["INR"],
      default: "INR",
      immutable: true,
    },
    sourceType: {
      type: String,
      required: true,
      enum: ["PAYMENT", "REFUND", "ADJUSTMENT", "REVERSAL"],
      immutable: true,
    },
    sourceId: { type: String, required: true, trim: true, immutable: true },
    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
      immutable: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      immutable: true,
    },
    createdAt: { type: Date, default: Date.now, immutable: true },
  },
  { versionKey: false },
);

schema.index(
  { ownerId: 1, ownerType: 1, createdAt: -1, _id: -1 },
  { name: "wallet_ledger_owner_date" },
);
schema.index(
  { walletId: 1, createdAt: -1, _id: -1 },
  { name: "wallet_ledger_wallet_date" },
);
schema.index(
  { ownerId: 1, idempotencyKey: 1 },
  { unique: true, name: "uniq_wallet_ledger_idempotency" },
);
schema.index(
  { sourceType: 1, sourceId: 1 },
  { unique: true, name: "uniq_wallet_ledger_source" },
);

export const WalletLedgerEntryModel = model<IWalletLedgerEntryDocument>(
  "WalletLedgerEntry",
  schema,
);
