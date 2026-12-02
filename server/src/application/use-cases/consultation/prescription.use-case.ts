import { Types } from "mongoose";
import type { Readable } from "node:stream";
import type { IConsultationRepository } from "@application/interfaces/repositories/IConsultationRepository.ts";
import type { IUserRepository } from "@application/interfaces/repositories/IUserRepository.ts";
import type { IQueueClinicContext } from "@application/interfaces/services/IQueueClinicContext.ts";
import { PrescriptionPdfService } from "@application/services/prescription-pdf.service.ts";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@shared/errors/index.ts";
import type { ConsultationRecord } from "@domain/entities/consultation.entity.ts";
export class PrescriptionUseCase {
  constructor(
    private readonly records: IConsultationRepository,
    private readonly users: IUserRepository,
    private readonly context: IQueueClinicContext,
    private readonly pdf = new PrescriptionPdfService(),
  ) {}
  async listPatient(patientUserId: string) {
    if (!Types.ObjectId.isValid(patientUserId))
      throw new BadRequestError("Patient identity is invalid");
    const rows = await this.records.listCompletedForPatient(patientUserId);
    return Promise.all(
      rows
        .filter((r) => r.data.prescriptions.length)
        .map(async (r) => {
          const [doctor, clinic] = await Promise.all([
            this.context.getVerifiedDoctor(r.clinicId, r.doctorUserId),
            this.context.getOperationalClinic(r.clinicId),
          ]);
          return {
            consultationId: r.id,
            doctorName: `${doctor.firstName} ${doctor.lastName}`,
            clinicName: clinic.name,
            appointmentId: r.appointmentId,
            visitDate: r.visitDetails.localDate,
            visitStartTime: r.visitDetails.localStartTime,
            visitEndTime: r.visitDetails.localEndTime,
            chiefComplaint: r.data.chiefComplaint,
            diagnoses: r.data.diagnoses.map((item) => item.diagnosis),
            prescribedAt: r.completedAt ?? r.startedAt,
            prescriptions: r.data.prescriptions,
          };
        }),
    );
  }
  private async generate(record: ConsultationRecord): Promise<Readable> {
    if (record.status !== "COMPLETED")
      throw new NotFoundError("Finalized prescription");
    if (!record.data.prescriptions.length)
      throw new NotFoundError("Prescription");
    const [clinic, doctor, patient] = await Promise.all([
      this.context.getOperationalClinic(record.clinicId),
      this.context.getVerifiedDoctor(record.clinicId, record.doctorUserId),
      record.patientUserId
        ? this.users.findById(record.patientUserId)
        : Promise.resolve(null),
    ]);
    return this.pdf.generate({
      record,
      clinic,
      doctor,
      patientName: patient?.name ?? record.patientNameSnapshot,
      patientEmail: patient?.email ?? null,
    });
  }
  async patientPdf(id: string, patientUserId: string) {
    if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(patientUserId))
      throw new BadRequestError("Prescription identity is invalid");
    const record = await this.records.findCompletedForPatient(
      id,
      patientUserId,
    );
    if (!record) throw new NotFoundError("Finalized prescription");
    return this.generate(record);
  }
  async doctorPdf(id: string, clinicId: string, doctorUserId: string) {
    await this.context.getOperationalClinic(clinicId);
    await this.context.getVerifiedDoctor(clinicId, doctorUserId);
    const record = await this.records.findById(id, clinicId);
    if (!record) throw new NotFoundError("Finalized prescription");
    if (record.doctorUserId !== doctorUserId)
      throw new ForbiddenError(
        "Doctors can only access their own prescriptions",
      );
    return this.generate(record);
  }
}
