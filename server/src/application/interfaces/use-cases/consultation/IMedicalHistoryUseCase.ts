import type { MedicalHistory } from "@domain/entities/consultation.entity.ts";
export interface IMedicalHistoryUseCase {
  update(
    patientUserId: string,
    clinicId: string,
    doctorUserId: string,
    actorUserId: string,
    history: unknown,
  ): Promise<{ history: MedicalHistory; updatedBy: string; updatedAt: Date }>;
  get(
    patientUserId: string,
    clinicId: string,
    doctorUserId: string,
  ): Promise<{
    history: MedicalHistory;
    updatedBy: string | null;
    updatedAt: Date | null;
  }>;
}
