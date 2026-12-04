import type { StoredDocument } from "@application/interfaces/services/IDocumentStorage.ts";
export interface IReadPatientHealthRecordUseCase {
  execute(
    patientUserId: string,
    recordId: string,
  ): Promise<StoredDocument & { fileName: string }>;
}
