import { Document, model, Schema, Types } from "mongoose";
export type BookingIntentStatus =
  "PENDING" | "FAILED" | "PROCESSING" | "SUCCEEDED" | "REVIEW";
export interface IAppointmentBookingIntentDocument extends Document {
  _id: Types.ObjectId;
  patientUserId: Types.ObjectId;
  clinicId: Types.ObjectId;
  doctorUserId: Types.ObjectId;
  clinicName: string;
  doctorName: string;
  listingId: string;
  localDate: string;
  timeZone: string;
  startsAt: Date;
  endsAt: Date;
  localStartTime: string;
  localEndTime: string;
  amountMinor: number;
  currency: string;
  idempotencyKey: string;
  fingerprint: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  paymentMethod: "RAZORPAY" | "WALLET";
  status: BookingIntentStatus;
  appointmentId: Types.ObjectId | null;
  reviewReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}
const schema = new Schema<IAppointmentBookingIntentDocument>(
  {
    patientUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    clinicId: {
      type: Schema.Types.ObjectId,
      ref: "Clinic",
      required: true,
      immutable: true,
    },
    doctorUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    clinicName: { type: String, required: true },
    doctorName: { type: String, required: true },
    listingId: { type: String, required: true },
    localDate: { type: String, required: true },
    timeZone: { type: String, required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    localStartTime: { type: String, required: true },
    localEndTime: { type: String, required: true },
    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },
    currency: { type: String, required: true, enum: ["INR"] },
    idempotencyKey: { type: String, required: true },
    fingerprint: { type: String, required: true },
    providerOrderId: { type: String, default: null },
    providerPaymentId: { type: String, default: null },
    paymentMethod: {
      type: String,
      enum: ["RAZORPAY", "WALLET"],
      default: "RAZORPAY",
      immutable: true,
    },
    status: {
      type: String,
      required: true,
      enum: ["PENDING", "FAILED", "PROCESSING", "SUCCEEDED", "REVIEW"],
      default: "PENDING",
    },
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },
    reviewReason: { type: String, default: null },
  },
  { timestamps: true, versionKey: false },
);
schema.index(
  { patientUserId: 1, idempotencyKey: 1 },
  { unique: true, name: "uniq_booking_intent_idempotency" },
);
schema.index(
  { providerOrderId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerOrderId: { $type: "string" } },
    name: "uniq_booking_intent_order",
  },
);
export const AppointmentBookingIntentModel =
  model<IAppointmentBookingIntentDocument>("AppointmentBookingIntent", schema);
