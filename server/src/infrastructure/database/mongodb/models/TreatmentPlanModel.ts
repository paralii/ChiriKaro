import { Document, model, Schema, Types } from "mongoose";
import type { TreatmentPlanRecord } from "@domain/entities/clinical-record.entity.ts";
export interface ITreatmentPlanDocument extends Document {
  _id: Types.ObjectId;
  clinicId: Types.ObjectId;
  consultationId: Types.ObjectId;
  patientUserId: Types.ObjectId | null;
  patientName: string;
  doctorUserId: Types.ObjectId;
  title: string;
  diagnosis: string;
  procedures: TreatmentPlanRecord["procedures"];
  status: TreatmentPlanRecord["status"];
  previousVersionId: Types.ObjectId | null;
  version: number;
  approvalHistory: Array<{
    decision: "APPROVED" | "REJECTED" | "CONSENT_RECORDED";
    actorUserId: Types.ObjectId;
    note: string;
    at: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}
const schema = new Schema<ITreatmentPlanDocument>(
  {
    clinicId: { type: Schema.Types.ObjectId, required: true, index: true },
    consultationId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    patientUserId: { type: Schema.Types.ObjectId, default: null, index: true },
    patientName: { type: String, required: true },
    doctorUserId: { type: Schema.Types.ObjectId, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    diagnosis: { type: String, default: "", maxlength: 4000 },
    procedures: {
      type: [
        {
          procedure: { type: String, required: true, maxlength: 500 },
          affectedTeeth: { type: [String], default: [] },
          estimatedCost: { type: Number, min: 0, default: null },
          requiredSessions: { type: Number, min: 1, default: null },
          instructions: { type: String, default: "", maxlength: 4000 },
        },
      ],
      default: [],
    },
    status: {
      type: String,
      enum: [
        "DRAFT",
        "PENDING_APPROVAL",
        "APPROVED",
        "REJECTED",
        "IN_PROGRESS",
        "COMPLETED",
      ],
      default: "DRAFT",
    },
    previousVersionId: { type: Schema.Types.ObjectId, default: null },
    version: { type: Number, min: 1, default: 1 },
    approvalHistory: {
      type: [
        {
          decision: { type: String, required: true },
          actorUserId: { type: Schema.Types.ObjectId, required: true },
          note: { type: String, default: "" },
          at: { type: Date, required: true },
        },
      ],
      default: [],
    },
  },
  { timestamps: true, versionKey: false },
);
schema.index({ consultationId: 1, createdAt: -1 });
schema.index({ patientUserId: 1, createdAt: -1 });
schema.index({ previousVersionId: 1 });
export const TreatmentPlanModel = model<ITreatmentPlanDocument>(
  "TreatmentPlan",
  schema,
);
