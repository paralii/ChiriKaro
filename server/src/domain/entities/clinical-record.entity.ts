export type FollowUpStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED" | "MISSED";
export type FollowUpRecord = {
  id: string;
  clinicId: string;
  consultationId: string;
  patientUserId: string | null;
  patientName: string;
  doctorUserId: string;
  scheduledAt: Date;
  timeZone: string;
  reason: string;
  notes: string;
  status: FollowUpStatus;
  rescheduleHistory: Array<{
    from: Date;
    to: Date;
    changedAt: Date;
    changedBy: string;
  }>;
  statusHistory: Array<{
    from: FollowUpStatus;
    to: FollowUpStatus;
    changedAt: Date;
    changedBy: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
};
export type TreatmentStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "IN_PROGRESS"
  | "COMPLETED";
export type TreatmentProcedure = {
  procedure: string;
  affectedTeeth: string[];
  estimatedCost: number | null;
  requiredSessions: number | null;
  instructions: string;
};
export type TreatmentPlanRecord = {
  id: string;
  clinicId: string;
  consultationId: string;
  patientUserId: string | null;
  patientName: string;
  doctorUserId: string;
  title: string;
  diagnosis: string;
  procedures: TreatmentProcedure[];
  status: TreatmentStatus;
  previousVersionId: string | null;
  version: number;
  approvalHistory: Array<{
    decision: "APPROVED" | "REJECTED" | "CONSENT_RECORDED";
    actorUserId: string;
    note: string;
    at: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
};
