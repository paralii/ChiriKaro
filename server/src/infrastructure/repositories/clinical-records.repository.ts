import { Types } from "mongoose";
import type { IClinicalRecordsRepository } from "@application/interfaces/repositories/IClinicalRecordsRepository.ts";
import type {
  FollowUpRecord,
  TreatmentPlanRecord,
} from "@domain/entities/clinical-record.entity.ts";
import type { ConsultationRecord } from "@domain/entities/consultation.entity.ts";
import { ConsultationModel } from "@infrastructure/database/mongodb/models/ConsultationModel.ts";
import { FollowUpModel } from "@infrastructure/database/mongodb/models/FollowUpModel.ts";
import { TreatmentPlanModel } from "@infrastructure/database/mongodb/models/TreatmentPlanModel.ts";

export class ClinicalRecordsRepository implements IClinicalRecordsRepository {
  async consultation(
    id: string,
    clinicId: string,
  ): Promise<ConsultationRecord | null> {
    if (![id, clinicId].every(Types.ObjectId.isValid)) return null;
    const doc = await ConsultationModel.findOne({
      _id: new Types.ObjectId(id),
      clinicId: new Types.ObjectId(clinicId),
    }).exec();
    return doc
      ? {
          id: doc._id.toString(),
          queueEntryId: doc.queueEntryId.toString(),
          clinicId: doc.clinicId.toString(),
          doctorUserId: doc.doctorUserId.toString(),
          patientUserId: doc.patientUserId?.toString() ?? null,
          patientNameSnapshot: doc.patientNameSnapshot,
          appointmentId: doc.appointmentId?.toString() ?? null,
          visitDetails: doc.visitDetails,
          status: doc.status,
          medicalHistorySnapshot: doc.medicalHistorySnapshot,
          data: doc.data,
          attachments: doc.attachments.map((a) => ({
            id: a._id.toString(),
            category: a.category,
            fileName: a.fileName,
            contentType: a.contentType,
            documentKey: a.documentKey,
            uploadedBy: a.uploadedBy.toString(),
            uploadedAt: a.uploadedAt,
          })),
          startedAt: doc.startedAt,
          startedBy: doc.startedBy.toString(),
          completedAt: doc.completedAt,
          completedBy: doc.completedBy?.toString() ?? null,
          createdAt: doc.createdAt,
          updatedAt: doc.updatedAt,
        }
      : null;
  }
  async followUps(
    filter: {
      patientUserId?: string;
      clinicId?: string;
      doctorUserId?: string;
    },
    order: "asc" | "desc",
  ) {
    return (await FollowUpModel.find(filter)
      .sort({ scheduledAt: order === "asc" ? 1 : -1 })
      .lean()
      .exec()) as unknown as FollowUpRecord[];
  }
  async followUpForPatient(id: string, patientUserId: string) {
    if (![id, patientUserId].every(Types.ObjectId.isValid)) return null;
    return (await FollowUpModel.findOne({ _id: id, patientUserId })
      .lean()
      .exec()) as FollowUpRecord | null;
  }
  async followUpForDoctor(id: string, clinicId: string, doctorUserId: string) {
    if (![id, clinicId, doctorUserId].every(Types.ObjectId.isValid))
      return null;
    return (await FollowUpModel.findOne({
      _id: id,
      clinicId,
      doctorUserId,
    }).exec()) as unknown as FollowUpRecord | null;
  }
  async createFollowUp(
    record: Omit<
      FollowUpRecord,
      "id" | "createdAt" | "updatedAt" | "rescheduleHistory" | "statusHistory"
    >,
  ) {
    const doc = await FollowUpModel.create(record);
    return doc.toObject() as unknown as FollowUpRecord;
  }
  async saveFollowUp(record: FollowUpRecord) {
    const doc = await FollowUpModel.findById(record.id).exec();
    if (!doc) throw new Error("Follow-up disappeared while saving");
    Object.assign(doc, record);
    await doc.save();
    return doc.toObject() as unknown as FollowUpRecord;
  }
  async plans(filter: {
    patientUserId?: string;
    clinicId?: string;
    doctorUserId?: string;
  }) {
    return (await TreatmentPlanModel.find(filter)
      .sort({ createdAt: -1 })
      .lean()
      .exec()) as unknown as TreatmentPlanRecord[];
  }
  async planForPatient(id: string, patientUserId: string) {
    if (![id, patientUserId].every(Types.ObjectId.isValid)) return null;
    const doc = await TreatmentPlanModel.findOne({ _id: id, patientUserId })
      .lean()
      .exec();
    if (!doc) return null;
    return {
      ...doc,
      id: doc._id.toString(),
      clinicId: doc.clinicId.toString(),
      consultationId: doc.consultationId.toString(),
      patientUserId: doc.patientUserId?.toString() ?? null,
      doctorUserId: doc.doctorUserId.toString(),
      previousVersionId: doc.previousVersionId?.toString() ?? null,
      approvalHistory: doc.approvalHistory.map((entry) => ({
        ...entry,
        actorUserId: entry.actorUserId.toString(),
      })),
    } as unknown as TreatmentPlanRecord;
  }
  async planForClinic(id: string, clinicId: string, doctorUserId?: string) {
    if (
      ![id, clinicId, ...(doctorUserId ? [doctorUserId] : [])].every(
        Types.ObjectId.isValid,
      )
    )
      return null;
    return (await TreatmentPlanModel.findOne({
      _id: id,
      clinicId,
      ...(doctorUserId ? { doctorUserId } : {}),
    }).exec()) as unknown as TreatmentPlanRecord | null;
  }
  async createPlan(
    record: Parameters<IClinicalRecordsRepository["createPlan"]>[0],
  ) {
    const doc = await TreatmentPlanModel.create(record);
    return doc.toObject() as unknown as TreatmentPlanRecord;
  }
  async savePlan(record: TreatmentPlanRecord) {
    const doc = await TreatmentPlanModel.findById(record.id).exec();
    if (!doc) throw new Error("Treatment plan disappeared while saving");
    const fields = Object.fromEntries(
      Object.entries(record).filter(([key]) => key !== "id" && key !== "_id"),
    );
    Object.assign(doc, fields);
    await doc.save();
    return doc.toObject() as unknown as TreatmentPlanRecord;
  }
  async deleteDraftPlan(id: string, clinicId: string, doctorUserId: string) {
    const result = await TreatmentPlanModel.findOneAndDelete({
      _id: id,
      clinicId,
      doctorUserId,
      status: "DRAFT",
    }).exec();
    return Boolean(result);
  }
}
