export interface IRemovePatientHealthRecordUseCase {
  execute(patientUserId: string, recordId: string): Promise<void>;
}
