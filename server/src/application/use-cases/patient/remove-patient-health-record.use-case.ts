import { Types } from "mongoose";
import type { IDocumentStorage } from "@application/interfaces/services/IDocumentStorage.ts";
import type { IPatientHealthRecordRepository } from "@application/interfaces/repositories/IPatientHealthRecordRepository.ts";
import {
  NotFoundError,
} from "@shared/errors/index.ts";

import type { IRemovePatientHealthRecordUseCase } from "@application/interfaces/use-cases/patient/IRemovePatientHealthRecordUseCase.ts";

export class RemovePatientHealthRecordUseCase implements IRemovePatientHealthRecordUseCase {
  constructor(
    private readonly records: IPatientHealthRecordRepository,
    private readonly storage: IDocumentStorage,
  ) {}

  async execute(patientUserId: string, recordId: string): Promise<void> {
    if (
      !Types.ObjectId.isValid(patientUserId) ||
      !Types.ObjectId.isValid(recordId)
    )
      throw new NotFoundError("Health record");
    const record = await this.records.findForPatient(recordId, patientUserId);
    if (!record) throw new NotFoundError("Health record");
    await this.storage.delete(record.documentKey);
    const removed = await this.records.deleteForPatient(
      recordId,
      patientUserId,
    );
    if (!removed) throw new NotFoundError("Health record");
  }
}
