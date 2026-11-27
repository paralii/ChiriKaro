import type { MedicalHistory } from "@domain/entities/consultation.entity.ts";

export interface IPatientHistoryRepository {
  getMedicalHistory(
    patientUserId: string,
  ): Promise<{
    history: MedicalHistory;
    updatedBy: string | null;
    updatedAt: Date | null;
  } | null>;
  updateMedicalHistory(
    patientUserId: string,
    actorUserId: string,
    history: MedicalHistory,
  ): Promise<{
    history: MedicalHistory;
    updatedBy: string;
    updatedAt: Date;
  } | null>;
}
