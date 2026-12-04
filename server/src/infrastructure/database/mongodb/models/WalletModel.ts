import { Document, model, Schema, Types } from "mongoose";

export interface IWalletDocument extends Document {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  ownerType: "PATIENT" | "CLINIC";
  currency: "INR";
  availableMinor: number;
  pendingMinor: number;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IWalletDocument>(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    ownerType: {
      type: String,
      required: true,
      enum: ["PATIENT", "CLINIC"],
      immutable: true,
    },
    currency: {
      type: String,
      required: true,
      enum: ["INR"],
      default: "INR",
      immutable: true,
    },
    availableMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
      default: 0,
    },
    pendingMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
      default: 0,
    },
  },
  { timestamps: true, versionKey: false },
);

schema.index(
  { ownerId: 1, ownerType: 1, currency: 1 },
  { unique: true, name: "uniq_wallet_owner_currency" },
);

export const WalletModel = model<IWalletDocument>("Wallet", schema);
