import { Types } from "mongoose";
import type {
  IPatientHealthRecordRepository,
  PatientHealthRecord,
} from "@application/interfaces/repositories/IPatientHealthRecordRepository.ts";
import { PatientHealthRecordModel } from "@infrastructure/database/mongodb/models/PatientHealthRecordModel.ts";

export class PatientHealthRecordRepository implements IPatientHealthRecordRepository {
  private toRecord(
    doc: InstanceType<typeof PatientHealthRecordModel>,
  ): PatientHealthRecord {
    return {
      id: doc._id.toString(),
      patientUserId: doc.patientUserId.toString(),
      category: doc.category,
      fileName: doc.fileName,
      contentType: doc.contentType,
      documentKey: doc.documentKey,
      fileSize: doc.fileSize,
      uploadedAt: doc.uploadedAt,
    };
  }
  async list(patientUserId: string) {
    const docs = await PatientHealthRecordModel.find({
      patientUserId: new Types.ObjectId(patientUserId),
    })
      .sort({ uploadedAt: -1 })
      .exec();
    return docs.map((doc) => this.toRecord(doc));
  }
  async create(record: Omit<PatientHealthRecord, "id">) {
    const doc = await PatientHealthRecordModel.create({
      ...record,
      patientUserId: new Types.ObjectId(record.patientUserId),
    });
    return this.toRecord(doc);
  }
  async findForPatient(id: string, patientUserId: string) {
    if (![id, patientUserId].every(Types.ObjectId.isValid)) return null;
    const doc = await PatientHealthRecordModel.findOne({
      _id: new Types.ObjectId(id),
      patientUserId: new Types.ObjectId(patientUserId),
    }).exec();
    return doc ? this.toRecord(doc) : null;
  }
  async deleteForPatient(id: string, patientUserId: string) {
    if (![id, patientUserId].every(Types.ObjectId.isValid)) return false;
    const result = await PatientHealthRecordModel.deleteOne({
      _id: new Types.ObjectId(id),
      patientUserId: new Types.ObjectId(patientUserId),
    }).exec();
    return result.deletedCount === 1;
  }
}
