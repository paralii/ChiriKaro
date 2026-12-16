import { Types } from "mongoose";
import type { IConsultationRepository } from "@application/interfaces/repositories/IConsultationRepository.ts";
import type { IClinicalRecordsRepository } from "@application/interfaces/repositories/IClinicalRecordsRepository.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class GetPatientAppointmentOutcomeUseCase {
  constructor(
    private readonly consultations: IConsultationRepository,
    private readonly clinicalRecords: IClinicalRecordsRepository,
  ) {}

  async execute(appointmentId: string, patientUserId: string) {
    if (![appointmentId, patientUserId].every(Types.ObjectId.isValid))
      throw new BadRequestError("Appointment identity is invalid");

    const consultation = await this.consultations.findCompletedForAppointmentAndPatient(
      appointmentId,
      patientUserId,
    );
    if (!consultation) return null;

    const [followUps, plans] = await Promise.all([
      this.clinicalRecords.followUps({
        patientUserId,
        clinicId: consultation.clinicId,
      }, "asc"),
      this.clinicalRecords.plans({
        patientUserId,
        clinicId: consultation.clinicId,
      }),
    ]);

    return {
      consultationId: consultation.id,
      completedAt: consultation.completedAt,
      visitDate: consultation.visitDetails.localDate,
      chiefComplaint: consultation.data.chiefComplaint,
      symptoms: consultation.data.symptoms,
      examinationFindings: consultation.data.examinationFindings,
      diagnoses: consultation.data.diagnoses,
      treatmentRecommendations: consultation.data.treatmentPlan,
      prescriptions: consultation.data.prescriptions,
      followUps: followUps
        .filter((item) => item.consultationId === consultation.id)
        .map(({ id, scheduledAt, timeZone, reason, notes, status }) => ({
          id,
          scheduledAt,
          timeZone,
          reason,
          notes,
          status,
        })),
      treatmentPlans: plans
        .filter(
          (item) =>
            item.consultationId === consultation.id && item.status !== "DRAFT",
        )
        .map(({ id, title, diagnosis, status, procedures }) => ({
          id,
          title,
          diagnosis,
          status,
          procedures,
        })),
    };
  }
}
