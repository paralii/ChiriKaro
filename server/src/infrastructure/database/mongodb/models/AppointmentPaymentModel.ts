import { Document, model, Schema, Types } from "mongoose";
import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";

export interface IAppointmentPaymentDocument extends Document {
  _id: Types.ObjectId;
  appointmentId: Types.ObjectId;
  patientUserId: Types.ObjectId;
  amountMinor: number;
  currency: string;
  status: PaymentStatus;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  paymentMethod: "RAZORPAY" | "WALLET";
  lastWebhookEventId: string | null;
  refundReviewStatus: "NOT_REQUIRED" | "PENDING_REVIEW";
  refundReservedAmountMinor: number;
  activeSettlementId: Types.ObjectId | null;
  completedSettlementId: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IAppointmentPaymentDocument>(
  {
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: "Appointment",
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
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.PENDING,
    },
    providerOrderId: { type: String, default: null },
    providerPaymentId: { type: String, default: null },
    paymentMethod: {
      type: String,
      required: true,
      enum: ["RAZORPAY", "WALLET"],
      default: "RAZORPAY",
      immutable: true,
    },
    lastWebhookEventId: { type: String, default: null },
    refundReviewStatus: {
      type: String,
      required: true,
      enum: ["NOT_REQUIRED", "PENDING_REVIEW"],
      default: "NOT_REQUIRED",
    },
    refundReservedAmountMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
      default: 0,
    },
    activeSettlementId: {
      type: Schema.Types.ObjectId,
      ref: "Settlement",
      default: null,
    },
    completedSettlementId: {
      type: Schema.Types.ObjectId,
      ref: "Settlement",
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

schema.index(
  { appointmentId: 1 },
  { unique: true, name: "uniq_payment_per_appointment" },
);
schema.index(
  { providerOrderId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerOrderId: { $type: "string" } },
    name: "uniq_razorpay_order",
  },
);
schema.index(
  { providerPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerPaymentId: { $type: "string" } },
    name: "uniq_razorpay_payment",
  },
);
schema.index(
  { activeSettlementId: 1 },
  { name: "appointment_payment_active_settlement" },
);

export const AppointmentPaymentModel = model<IAppointmentPaymentDocument>(
  "AppointmentPayment",
  schema,
);
