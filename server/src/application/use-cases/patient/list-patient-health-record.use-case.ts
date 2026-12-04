import { Types } from "mongoose";
import type { IDocumentStorage } from "@application/interfaces/services/IDocumentStorage.ts";
import type { IPatientHealthRecordRepository } from "@application/interfaces/repositories/IPatientHealthRecordRepository.ts";
import {
  BadRequestError,
} from "@shared/errors/index.ts";

import type { PatientHealthRecordView } from "@application/dto/patient/patient-health-record.dto.ts";
import type { IListPatientHealthRecordsUseCase } from "@application/interfaces/use-cases/patient/IListPatientHealthRecordsUseCase.ts";

export class ListPatientHealthRecordsUseCase implements IListPatientHealthRecordsUseCase {
  constructor(
    private readonly records: IPatientHealthRecordRepository,
    private readonly storage: IDocumentStorage,
  ) {}

  async execute(patientUserId: string): Promise<PatientHealthRecordView[]> {
    if (!Types.ObjectId.isValid(patientUserId))
      throw new BadRequestError("Patient identity is invalid");
    const records = await this.records.list(patientUserId);
    return records.map(
      ({ documentKey: _key, patientUserId: _patientId, ...record }) => {
        void _patientId;
        void _key;
        return record;
      },
    );
  }
}
