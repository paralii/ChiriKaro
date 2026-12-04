import { Types } from "mongoose";
import type { IDocumentStorage } from "@application/interfaces/services/IDocumentStorage.ts";
import type { IPatientHealthRecordRepository } from "@application/interfaces/repositories/IPatientHealthRecordRepository.ts";
import type { PatientHealthRecordCategory } from "@infrastructure/database/mongodb/models/PatientHealthRecordModel.ts";
import {
  BadRequestError,
  ValidationError,
} from "@shared/errors/index.ts";

import type { PatientHealthRecordView } from "@application/dto/patient/patient-health-record.dto.ts";
import type { IUploadPatientHealthRecordUseCase } from "@application/interfaces/use-cases/patient/IUploadPatientHealthRecordUseCase.ts";

const CATEGORIES = [
  "DENTAL_X_RAYS",
  "MEDICAL_REPORTS",
  "DENTAL_REPORTS",
  "PRESCRIPTIONS",
  "LAB_REPORTS",
  "PREVIOUS_TREATMENT_RECORDS",
  "OTHER_DOCUMENTS",
] as const;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const safeName = (value: string) => {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    /* Keep malformed filename text for safe normalization. */
  }
  return [...decoded.trim()]
    .map((character) =>
      character.charCodeAt(0) < 32 || /[\\/]/.test(character) ? "_" : character,
    )
    .join("")
    .slice(0, 180);
};

export class UploadPatientHealthRecordUseCase implements IUploadPatientHealthRecordUseCase {
  constructor(
    private readonly records: IPatientHealthRecordRepository,
    private readonly storage: IDocumentStorage,
  ) {}

  async execute(
    patientUserId: string,
    fileName: string,
    contentType: string,
    content: Buffer,
    category: unknown,
  ): Promise<PatientHealthRecordView> {
    if (!Types.ObjectId.isValid(patientUserId))
      throw new BadRequestError("Patient identity is invalid");
    if (!content.length || content.length > MAX_FILE_SIZE)
      throw new ValidationError("Document must be between 1 byte and 10 MB");
    if (
      !new Set(["application/pdf", "image/jpeg", "image/png"]).has(contentType)
    )
      throw new ValidationError("Documents must be PDF, JPEG, or PNG files");
    const name = safeName(fileName);
    if (!name) throw new ValidationError("A file name is required");
    if (
      category !== undefined &&
      category !== "" &&
      !CATEGORIES.includes(category as PatientHealthRecordCategory)
    )
      throw new ValidationError("Health record category is invalid");
    const documentKey = await this.storage.save(content, contentType);
    try {
      const record = await this.records.create({
        patientUserId,
        category: category ? (category as PatientHealthRecordCategory) : null,
        fileName: name,
        contentType,
        documentKey,
        fileSize: content.length,
        uploadedAt: new Date(),
      });
      return {
        id: record.id,
        category: record.category,
        fileName: record.fileName,
        contentType: record.contentType,
        fileSize: record.fileSize,
        uploadedAt: record.uploadedAt,
      };
    } catch (error) {
      await this.storage.delete(documentKey);
      throw error;
    }
  }
}
