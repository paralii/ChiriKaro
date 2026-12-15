import { Types } from "mongoose";
import type { IConsultationRepository } from "@application/interfaces/repositories/IConsultationRepository.ts";
import type { IAppointmentRepository } from "@application/interfaces/repositories/IAppointmentRepository.ts";
import type { IQueueRepository } from "@application/interfaces/repositories/IQueueRepository.ts";
import type { IUserRepository } from "@application/interfaces/repositories/IUserRepository.ts";
import type { IPatientHistoryRepository } from "@application/interfaces/repositories/IPatientHistoryRepository.ts";
import type { IQueueClinicContext } from "@application/interfaces/services/IQueueClinicContext.ts";
import type { IMedicalHistoryUseCase } from "@application/interfaces/use-cases/consultation/IMedicalHistoryUseCase.ts";
import type { IConsultationUseCase } from "@application/interfaces/use-cases/consultation/IConsultationUseCase.ts";
import type {
  ConsultationData,
  ConsultationRecord,
  MedicalHistory,
} from "@domain/entities/consultation.entity.ts";
import { QueueEntryStatus } from "@domain/enum/queue-entry-status.enum.ts";
import { Role } from "@domain/value-objects/Role.ts";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@shared/errors/index.ts";
import type { ConsultationDTO } from "@application/dto/consultation/consultation.dto.ts";
import type { IConsultationAttachmentUseCase } from "@application/interfaces/use-cases/consultation/IConsultationAttachmentUseCase.ts";
import type { PrescriptionUseCase } from "@application/use-cases/consultation/prescription.use-case.ts";
import type { QueueNotificationService } from "@application/services/queue-notification.service.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";

const EMPTY_HISTORY: MedicalHistory = {
  existingConditions: [],
  allergies: [],
  medications: [],
  previousSurgeries: [],
  dentalHistory: "",
  remarks: "",
};
const EMPTY_DATA: ConsultationData = {
  chiefComplaint: "",
  symptoms: [],
  painLevel: null,
  examinationFindings: "",
  clinicalNotes: "",
  dentalChart: [],
  diagnoses: [],
  treatmentPlan: [],
  prescriptions: [],
};
import { parseConsultationData } from "@application/services/consultation-data.validation.ts";
function dto(record: ConsultationRecord): ConsultationDTO {
  return {
    ...record,
    attachments: record.attachments.map(
      ({ documentKey: _key, ...attachment }) => {
        void _key;
        return attachment;
      },
    ),
  };
}

export class ConsultationUseCase implements IConsultationUseCase {
  constructor(
    private readonly records: IConsultationRepository,
    private readonly queue: IQueueRepository,
    private readonly users: IUserRepository,
    private readonly context: IQueueClinicContext,
    private readonly appointments: IAppointmentRepository,
    private readonly medicalHistory: IMedicalHistoryUseCase,
    private readonly attachments: IConsultationAttachmentUseCase,
    private readonly prescriptions: PrescriptionUseCase,
    private readonly patientHistory: IPatientHistoryRepository,
    private readonly queueNotifications?: QueueNotificationService,
    private readonly notifications?: ICreateNotificationUseCase,
  ) {}
  private async authorize(clinicId: string, doctorUserId: string) {
    if (!Types.ObjectId.isValid(doctorUserId))
      throw new BadRequestError("Doctor identity is invalid");
    await this.context.getOperationalClinic(clinicId);
    await this.context.getVerifiedDoctor(clinicId, doctorUserId);
  }
  private async owned(id: string, clinicId: string, doctorUserId: string) {
    const item = await this.records.findById(id, clinicId);
    if (!item) throw new NotFoundError("Consultation");
    if (item.doctorUserId !== doctorUserId)
      throw new ForbiddenError(
        "Doctors can only access their own consultations",
      );
    return item;
  }
  private async currentHistory(
    patientUserId: string | null,
  ): Promise<MedicalHistory> {
    if (!patientUserId) return { ...EMPTY_HISTORY };
    const current = await this.patientHistory.getMedicalHistory(patientUserId);
    return current?.history ?? { ...EMPTY_HISTORY };
  }
  async open(queueEntryId: string, clinicId: string, doctorUserId: string) {
    await this.authorize(clinicId, doctorUserId);
    const entry = await this.queue.findByIdForClinic(queueEntryId, clinicId);
    if (!entry) throw new NotFoundError("Queue entry");
    if (entry.doctorUserId !== doctorUserId)
      throw new ForbiddenError("Doctors can only open their own queue entries");
    if (
      ![QueueEntryStatus.WAITING, QueueEntryStatus.IN_CONSULTATION].includes(
        entry.status,
      )
    )
      throw new ConflictError(
        "This queue entry cannot be opened for consultation",
      );
    const existing = await this.records.findByQueueEntry(entry.id);
    if (existing) return dto(existing);
    if (entry.status === QueueEntryStatus.WAITING) {
      const moved = await this.queue.transitionStatusForClinic({
        queueEntryId: entry.id,
        clinicId,
        expectedStatus: QueueEntryStatus.WAITING,
        nextStatus: QueueEntryStatus.IN_CONSULTATION,
        actorUserId: doctorUserId,
        actorRole: Role.DOCTOR,
        changedAt: new Date(),
      });
      if (!moved)
        throw new ConflictError("Queue status changed. Refresh and retry.");
      await this.queueNotifications?.statusChanged(moved);
    }
    const now = new Date();
    const appointment = entry.appointmentId
      ? await this.appointments.findConfirmedForQueue(
          entry.appointmentId,
          clinicId,
        )
      : null;
    const record: ConsultationRecord = {
      id: new Types.ObjectId().toString(),
      queueEntryId: entry.id,
      clinicId,
      doctorUserId,
      patientUserId: entry.patientUserId,
      patientNameSnapshot: entry.patientNameSnapshot,
      appointmentId: entry.appointmentId,
      visitDetails: {
        localDate: entry.localDate,
        localStartTime: appointment?.slot.localStartTime ?? null,
        localEndTime: appointment?.slot.localEndTime ?? null,
        tokenNumber: entry.tokenNumber,
        clinicName: entry.clinicNameSnapshot,
      },
      status: "IN_PROGRESS",
      medicalHistorySnapshot: await this.currentHistory(entry.patientUserId),
      data: { ...EMPTY_DATA },
      attachments: [],
      startedAt: now,
      startedBy: doctorUserId,
      completedAt: null,
      completedBy: null,
      createdAt: now,
      updatedAt: now,
    };
    try {
      return dto(await this.records.create(record));
    } catch (error) {
      const retry = await this.records.findByQueueEntry(entry.id);
      if (retry?.doctorUserId === doctorUserId) return dto(retry);
      throw error;
    }
  }
  async get(id: string, clinicId: string, doctorUserId: string) {
    await this.authorize(clinicId, doctorUserId);
    return dto(await this.owned(id, clinicId, doctorUserId));
  }
  async listPatient(
    patientUserId: string,
    clinicId: string,
    doctorUserId: string,
  ) {
    await this.authorize(clinicId, doctorUserId);
    if (!Types.ObjectId.isValid(patientUserId))
      throw new BadRequestError("Patient identity is invalid");
    return (await this.records.listForPatient(patientUserId, clinicId)).map(
      dto,
    );
  }
  listPatientPrescriptions(patientUserId: string) {
    return this.prescriptions.listPatient(patientUserId);
  }
  patientPrescriptionPdf(id: string, patientUserId: string) {
    return this.prescriptions.patientPdf(id, patientUserId);
  }
  doctorPrescriptionPdf(id: string, clinicId: string, doctorUserId: string) {
    return this.prescriptions.doctorPdf(id, clinicId, doctorUserId);
  }
  async save(
    id: string,
    clinicId: string,
    doctorUserId: string,
    _actorUserId: string,
    data: unknown,
    snapshot?: unknown,
  ) {
    await this.authorize(clinicId, doctorUserId);
    const current = await this.owned(id, clinicId, doctorUserId);
    if (current.status !== "IN_PROGRESS")
      throw new ConflictError(
        "Completed consultations are historical and cannot be changed",
      );
    const updated = await this.records.saveDraft(
      id,
      clinicId,
      doctorUserId,
      parseConsultationData(data),
      snapshot === undefined
        ? current.medicalHistorySnapshot
        : (
            await import("@application/services/consultation-data.validation.ts")
          ).parseMedicalHistory(snapshot),
    );
    if (!updated)
      throw new ConflictError(
        "Consultation changed or was finalized. Refresh before saving.",
      );
    return dto(updated);
  }
  async updateMedicalHistory(
    patientUserId: string,
    clinicId: string,
    doctorUserId: string,
    actorUserId: string,
    value: MedicalHistory,
  ) {
    return this.medicalHistory.update(
      patientUserId,
      clinicId,
      doctorUserId,
      actorUserId,
      value,
    );
  }
  async getMedicalHistory(
    patientUserId: string,
    clinicId: string,
    doctorUserId: string,
  ) {
    return this.medicalHistory.get(patientUserId, clinicId, doctorUserId);
  }
  async finalize(
    id: string,
    clinicId: string,
    doctorUserId: string,
    actorUserId: string,
  ) {
    await this.authorize(clinicId, doctorUserId);
    const record = await this.owned(id, clinicId, doctorUserId);
    if (record.status === "COMPLETED")
      throw new ConflictError("Consultation has already been completed");
    const entry = await this.queue.findByIdForClinic(
      record.queueEntryId,
      clinicId,
    );
    if (!entry || entry.status !== QueueEntryStatus.IN_CONSULTATION)
      throw new ConflictError(
        "The consultation queue entry is no longer in consultation",
      );
    const completed = await this.records.finalize(
      id,
      clinicId,
      doctorUserId,
      actorUserId,
      new Date(),
    );
    if (!completed)
      throw new ConflictError("Consultation changed or was already completed");
    const moved = await this.queue.transitionStatusForClinic({
      queueEntryId: entry.id,
      clinicId,
      expectedStatus: QueueEntryStatus.IN_CONSULTATION,
      nextStatus: QueueEntryStatus.COMPLETED,
      actorUserId,
      actorRole: Role.DOCTOR,
      changedAt: new Date(),
    });
    if (!moved)
      throw new ConflictError(
        "Consultation was completed but queue completion needs reconciliation",
      );
    if (record.appointmentId)
      await this.appointments.completeForConsultation(
        record.appointmentId,
        clinicId,
        completed.completedAt ?? new Date(),
      );
    await this.queueNotifications?.statusChanged(moved);
    if (completed.patientUserId && completed.data.prescriptions.length) {
      try {
        await this.notifications?.execute({
          userId: completed.patientUserId,
          type: NotificationType.PRESCRIPTION_READY,
          title: "Prescription ready",
          message: "Your doctor finalized a prescription from your visit. Open your patient portal to review it.",
          targetPath: "/patient/prescriptions",
          eventKey: `consultation:${completed.id}:prescription-ready`,
        });
      } catch {
        // Consultation completion remains saved if notification delivery fails.
      }
    }
    return dto(completed);
  }
  async addAttachment(
    id: string,
    clinicId: string,
    doctorUserId: string,
    actorUserId: string,
    fileName: string,
    contentType: string,
    content: Buffer,
    category: string,
  ) {
    return this.attachments.add(
      id,
      clinicId,
      doctorUserId,
      actorUserId,
      fileName,
      contentType,
      content,
      category,
    ) as Promise<ConsultationDTO>;
  }
  async readAttachment(
    id: string,
    clinicId: string,
    doctorUserId: string,
    attachmentId: string,
  ) {
    return this.attachments.read(id, clinicId, doctorUserId, attachmentId);
  }
  async deleteAttachment(
    id: string,
    clinicId: string,
    doctorUserId: string,
    attachmentId: string,
  ) {
    return this.attachments.delete(id, clinicId, doctorUserId, attachmentId);
  }
}
