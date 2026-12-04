import { Document, model, Schema, Types } from "mongoose";
import type { FollowUpRecord } from "@domain/entities/clinical-record.entity.ts";
export interface IFollowUpDocument extends Document {
  _id: Types.ObjectId;
  clinicId: Types.ObjectId;
  consultationId: Types.ObjectId;
  patientUserId: Types.ObjectId | null;
  patientName: string;
  doctorUserId: Types.ObjectId;
  scheduledAt: Date;
  timeZone: string;
  reason: string;
  notes: string;
  status: FollowUpRecord["status"];
  rescheduleHistory: Array<{
    from: Date;
    to: Date;
    changedAt: Date;
    changedBy: Types.ObjectId;
  }>;
  statusHistory: Array<{
    from: FollowUpRecord["status"];
    to: FollowUpRecord["status"];
    changedAt: Date;
    changedBy: Types.ObjectId;
  }>;
  createdAt: Date;
  updatedAt: Date;
}
const schema = new Schema<IFollowUpDocument>(
  {
    clinicId: { type: Schema.Types.ObjectId, required: true, index: true },
    consultationId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    patientUserId: { type: Schema.Types.ObjectId, default: null, index: true },
    patientName: { type: String, required: true, trim: true },
    doctorUserId: { type: Schema.Types.ObjectId, required: true, index: true },
    scheduledAt: { type: Date, required: true },
    timeZone: { type: String, required: true, default: "Asia/Kolkata" },
    reason: { type: String, required: true, trim: true, maxlength: 1000 },
    notes: { type: String, default: "", maxlength: 4000 },
    status: {
      type: String,
      enum: ["SCHEDULED", "COMPLETED", "CANCELLED", "MISSED"],
      default: "SCHEDULED",
    },
    rescheduleHistory: {
      type: [
        {
          from: Date,
          to: Date,
          changedAt: Date,
          changedBy: Schema.Types.ObjectId,
        },
      ],
      default: [],
    },
    statusHistory: {
      type: [
        {
          from: String,
          to: String,
          changedAt: Date,
          changedBy: Schema.Types.ObjectId,
        },
      ],
      default: [],
    },
  },
  { timestamps: true, versionKey: false },
);
schema.index({ patientUserId: 1, scheduledAt: 1 });
schema.index({ clinicId: 1, doctorUserId: 1, scheduledAt: 1 });
export const FollowUpModel = model<IFollowUpDocument>("FollowUp", schema);
