import type { PatientHealthRecordView } from "@application/dto/patient/patient-health-record.dto.ts";
export interface IListPatientHealthRecordsUseCase {
  execute(patientUserId: string): Promise<PatientHealthRecordView[]>;
}
