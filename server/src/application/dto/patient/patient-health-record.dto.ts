import type { PatientHealthRecordCategory } from "@infrastructure/database/mongodb/models/PatientHealthRecordModel.ts";

export type PatientHealthRecordView = {
  id: string;
  category: PatientHealthRecordCategory | null;
  fileName: string;
  contentType: string;
  fileSize: number;
  uploadedAt: Date;
};
