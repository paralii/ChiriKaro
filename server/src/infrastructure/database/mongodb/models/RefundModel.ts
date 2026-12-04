import { Document, model, Schema, Types } from "mongoose";
import { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import { RefundDestination } from "@domain/enum/refund-destination.enum.ts";

export interface IRefundDocument extends Document {
  _id: Types.ObjectId;
  paymentId: Types.ObjectId;
  appointmentId: Types.ObjectId;
  clinicId: Types.ObjectId;
  patientUserId: Types.ObjectId;
  amountMinor: number;
  currency: "INR";
  status: RefundStatus;
  destination: RefundDestination;
  reason: string;
  idempotencyKey: string;
  requestedBy: Types.ObjectId;
  reviewedBy: Types.ObjectId | null;
  reviewedAt: Date | null;
  processedAt: Date | null;
  providerRefundId: string | null;
  failureCode: string | null;
  walletCreditedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IRefundDocument>(
  {
    paymentId: {
      type: Schema.Types.ObjectId,
      ref: "AppointmentPayment",
      required: true,
      immutable: true,
    },
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
      immutable: true,
    },
    clinicId: {
      type: Schema.Types.ObjectId,
      ref: "Clinic",
      required: true,
      immutable: true,
    },
    patientUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
      immutable: true,
    },
    currency: { type: String, required: true, enum: ["INR"], immutable: true },
    status: {
      type: String,
      required: true,
      enum: Object.values(RefundStatus),
      default: RefundStatus.PENDING_REVIEW,
    },
    destination: {
      type: String,
      required: true,
      enum: Object.values(RefundDestination),
      default: RefundDestination.ORIGINAL_PAYMENT_METHOD,
      immutable: true,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
      immutable: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 128,
      immutable: true,
    },
    requestedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    processedAt: { type: Date, default: null },
    providerRefundId: { type: String, default: null, trim: true },
    failureCode: { type: String, default: null, maxlength: 200 },
    walletCreditedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

schema.index({ patientUserId: 1, createdAt: -1 });
schema.index({ paymentId: 1, createdAt: -1 });
schema.index(
  { clinicId: 1, status: 1, createdAt: -1, _id: -1 },
  { name: "refund_clinic_status_date" },
);
schema.index({ status: 1, createdAt: -1 });
schema.index(
  { patientUserId: 1, idempotencyKey: 1 },
  { unique: true, name: "uniq_patient_refund_idempotency" },
);
schema.index(
  { providerRefundId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerRefundId: { $type: "string" } },
    name: "uniq_provider_refund_id",
  },
);

export const RefundModel = model<IRefundDocument>("Refund", schema);
