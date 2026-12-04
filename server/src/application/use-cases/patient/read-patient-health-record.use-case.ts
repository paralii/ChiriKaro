import { Types } from "mongoose";
import type { IDocumentStorage } from "@application/interfaces/services/IDocumentStorage.ts";
import type { IPatientHealthRecordRepository } from "@application/interfaces/repositories/IPatientHealthRecordRepository.ts";
import {
  NotFoundError,
} from "@shared/errors/index.ts";

import type { IReadPatientHealthRecordUseCase } from "@application/interfaces/use-cases/patient/IReadPatientHealthRecordUseCase.ts";

export class ReadPatientHealthRecordUseCase implements IReadPatientHealthRecordUseCase {
  constructor(
    private readonly records: IPatientHealthRecordRepository,
    private readonly storage: IDocumentStorage,
  ) {}

  async execute(patientUserId: string, recordId: string) {
    if (
      !Types.ObjectId.isValid(patientUserId) ||
      !Types.ObjectId.isValid(recordId)
    )
      throw new NotFoundError("Health record");
    const record = await this.records.findForPatient(recordId, patientUserId);
    if (!record) throw new NotFoundError("Health record");
    const file = await this.storage.read(record.documentKey);
    return { ...file, fileName: record.fileName };
  }
}
