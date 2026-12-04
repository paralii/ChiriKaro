import { Document, model, Schema, Types } from "mongoose";
export interface IWalletTopupDocument extends Document {
  _id: Types.ObjectId;
  patientUserId: Types.ObjectId;
  amountMinor: number;
  currency: "INR";
  idempotencyKey: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  lastWebhookEventId: string | null;
  status: "PENDING" | "SUCCEEDED" | "FAILED";
  createdAt: Date;
  updatedAt: Date;
}
const schema = new Schema<IWalletTopupDocument>(
  {
    patientUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    amountMinor: {
      type: Number,
      required: true,
      min: 10000,
      max: 10000000,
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
    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 128,
      immutable: true,
    },
    providerOrderId: { type: String, default: null },
    providerPaymentId: { type: String, default: null },
    lastWebhookEventId: { type: String, default: null },
    status: {
      type: String,
      required: true,
      enum: ["PENDING", "SUCCEEDED", "FAILED"],
      default: "PENDING",
    },
  },
  { timestamps: true, versionKey: false },
);
schema.index(
  { patientUserId: 1, idempotencyKey: 1 },
  { unique: true, name: "uniq_wallet_topup_idempotency" },
);
schema.index(
  { providerOrderId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerOrderId: { $type: "string" } },
    name: "uniq_wallet_topup_provider_order",
  },
);
schema.index({ patientUserId: 1, createdAt: -1 });
export const WalletTopupModel = model<IWalletTopupDocument>(
  "WalletTopup",
  schema,
);
