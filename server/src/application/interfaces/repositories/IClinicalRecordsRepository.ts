import type {
  FollowUpRecord,
  TreatmentPlanRecord,
} from "@domain/entities/clinical-record.entity.ts";
import type { ConsultationRecord } from "@domain/entities/consultation.entity.ts";

export interface IClinicalRecordsRepository {
  consultation(
    id: string,
    clinicId: string,
  ): Promise<ConsultationRecord | null>;
  followUps(
    filter: {
      patientUserId?: string;
      clinicId?: string;
      doctorUserId?: string;
    },
    order: "asc" | "desc",
  ): Promise<FollowUpRecord[]>;
  followUpForPatient(
    id: string,
    patientUserId: string,
  ): Promise<FollowUpRecord | null>;
  followUpForDoctor(
    id: string,
    clinicId: string,
    doctorUserId: string,
  ): Promise<FollowUpRecord | null>;
  createFollowUp(
    record: Omit<
      FollowUpRecord,
      "id" | "createdAt" | "updatedAt" | "rescheduleHistory" | "statusHistory"
    >,
  ): Promise<FollowUpRecord>;
  saveFollowUp(record: FollowUpRecord): Promise<FollowUpRecord>;
  plans(filter: {
    patientUserId?: string;
    clinicId?: string;
    doctorUserId?: string;
  }): Promise<TreatmentPlanRecord[]>;
  planForPatient(
    id: string,
    patientUserId: string,
  ): Promise<TreatmentPlanRecord | null>;
  planForClinic(
    id: string,
    clinicId: string,
    doctorUserId?: string,
  ): Promise<TreatmentPlanRecord | null>;
  createPlan(
    record: Pick<
      TreatmentPlanRecord,
      | "clinicId"
      | "consultationId"
      | "patientUserId"
      | "patientName"
      | "doctorUserId"
      | "title"
      | "diagnosis"
      | "procedures"
    > &
      Partial<Pick<TreatmentPlanRecord, "previousVersionId" | "version">>,
  ): Promise<TreatmentPlanRecord>;
  savePlan(record: TreatmentPlanRecord): Promise<TreatmentPlanRecord>;
  deleteDraftPlan(
    id: string,
    clinicId: string,
    doctorUserId: string,
  ): Promise<boolean>;
}
