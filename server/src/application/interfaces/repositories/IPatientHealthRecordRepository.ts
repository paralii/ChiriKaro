import type { PatientHealthRecordCategory } from "@infrastructure/database/mongodb/models/PatientHealthRecordModel.ts";

export type PatientHealthRecord = {
  id: string;
  patientUserId: string;
  category: PatientHealthRecordCategory | null;
  fileName: string;
  contentType: string;
  documentKey: string;
  fileSize: number;
  uploadedAt: Date;
};
export interface IPatientHealthRecordRepository {
  list(patientUserId: string): Promise<PatientHealthRecord[]>;
  create(record: Omit<PatientHealthRecord, "id">): Promise<PatientHealthRecord>;
  findForPatient(
    id: string,
    patientUserId: string,
  ): Promise<PatientHealthRecord | null>;
  deleteForPatient(id: string, patientUserId: string): Promise<boolean>;
}
