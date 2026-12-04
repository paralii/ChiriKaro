import type { PatientHealthRecordView } from "@application/dto/patient/patient-health-record.dto.ts";
export interface IUploadPatientHealthRecordUseCase {
  execute(
    patientUserId: string,
    fileName: string,
    contentType: string,
    content: Buffer,
    category: unknown,
  ): Promise<PatientHealthRecordView>;
}
