import type { IClinicalRecordsRepository } from "@application/interfaces/repositories/IClinicalRecordsRepository.ts";
import type { IClinicRepository } from "@application/interfaces/repositories/IClinicRepository.ts";
import type { FollowUpStatus } from "@domain/entities/clinical-record.entity.ts";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";

const FALLBACK_TIME_ZONE = "Asia/Kolkata";

function localDateTime(date: string, time: string, zone: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time))
    throw new ValidationError("A local date and time are required");
  const label = `${date}T${time}`;
  const guess = new Date(`${label}:00Z`);
  if (
    Number.isNaN(guess.getTime()) ||
    guess.toISOString().slice(0, 16) !== label
  )
    throw new ValidationError("Follow-up date or time is invalid");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(guess);
  const v = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const normalized = Date.UTC(
    Number(v.year),
    Number(v.month) - 1,
    Number(v.day),
    Number(v.hour),
    Number(v.minute),
  );
  const target = Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
    Number(time.slice(0, 2)),
    Number(time.slice(3, 5)),
  );
  const result = new Date(guess.getTime() + target - normalized);
  const resolved = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(result);
  const r = Object.fromEntries(resolved.map((p) => [p.type, p.value]));
  if (`${r.year}-${r.month}-${r.day}T${r.hour}:${r.minute}` !== label)
    throw new ValidationError(
      "That local time does not exist in the clinic timezone",
    );
  return result;
}
type FollowUpRepository = Pick<
  IClinicalRecordsRepository,
  | "consultation"
  | "followUps"
  | "followUpForPatient"
  | "followUpForDoctor"
  | "createFollowUp"
  | "saveFollowUp"
>;

export class ClinicalFollowUpsService {
  constructor(
    private readonly records: FollowUpRepository,
    private readonly clinics: Pick<IClinicRepository, "findById">,
  ) {}
  async listFollowUps(patientUserId: string) {
    return (await this.records.followUps({ patientUserId }, "desc")).map(
      (row) => ({
        ...row,
        timing:
          row.status !== "SCHEDULED"
            ? "HISTORICAL"
            : row.scheduledAt.getTime() < Date.now()
              ? "OVERDUE"
              : "UPCOMING",
      }),
    );
  }
  async patientForDoctorConsultation(
    consultationId: string,
    clinicId: string,
    doctorUserId: string,
  ) {
    const consultation = await this.records.consultation(
      consultationId,
      clinicId,
    );
    if (!consultation) throw new NotFoundError("Consultation");
    if (consultation.doctorUserId !== doctorUserId)
      throw new ForbiddenError(
        "Doctors can only access their own consultations",
      );
    if (consultation.status !== "IN_PROGRESS")
      throw new ForbiddenError(
        "Patient health records are available during active consultations only",
      );
    return consultation.patientUserId;
  }
  async getFollowUp(id: string, patientUserId: string) {
    const row = await this.records.followUpForPatient(id, patientUserId);
    if (!row) throw new NotFoundError("Follow-up");
    return row;
  }
  async createFollowUp(input: {
    consultationId: string;
    clinicId: string;
    doctorUserId: string;
    body: Record<string, unknown>;
  }) {
    const { consultationId, clinicId, doctorUserId, body } = input;
    const consultation = await this.records.consultation(
      consultationId,
      clinicId,
    );
    if (!consultation) throw new NotFoundError("Consultation");
    if (consultation.doctorUserId !== doctorUserId)
      throw new ForbiddenError(
        "Doctors can only access their own consultations",
      );
    const clinic = await this.clinics.findById(clinicId);
    const timeZone = clinic?.timeZone || FALLBACK_TIME_ZONE;
    const scheduledAt = body.scheduledAt
      ? new Date(String(body.scheduledAt))
      : localDateTime(
          String(body.date ?? ""),
          String(body.time ?? ""),
          timeZone,
        );
    if (!Number.isFinite(scheduledAt.getTime()))
      throw new ValidationError("Scheduled date and time are invalid");
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!reason) throw new ValidationError("Follow-up reason is required");
    return this.records.createFollowUp({
      clinicId,
      consultationId: consultation.id,
      patientUserId: consultation.patientUserId,
      patientName: consultation.patientNameSnapshot,
      doctorUserId,
      scheduledAt,
      timeZone,
      reason,
      notes: typeof body.notes === "string" ? body.notes : "",
      status: "SCHEDULED",
    });
  }
  async updateFollowUp(
    id: string,
    clinicId: string,
    doctorUserId: string,
    body: Record<string, unknown>,
  ) {
    const row = await this.records.followUpForDoctor(
      id,
      clinicId,
      doctorUserId,
    );
    if (!row) throw new NotFoundError("Follow-up");
    if (body.date || body.time || body.scheduledAt) {
      const date = body.scheduledAt
        ? new Date(String(body.scheduledAt))
        : localDateTime(
            String(body.date ?? ""),
            String(body.time ?? ""),
            row.timeZone || FALLBACK_TIME_ZONE,
          );
      if (!Number.isFinite(date.getTime()))
        throw new ValidationError("Scheduled date and time are invalid");
      row.rescheduleHistory.push({
        from: row.scheduledAt,
        to: date,
        changedAt: new Date(),
        changedBy: doctorUserId,
      });
      row.scheduledAt = date;
    }
    if (body.reason !== undefined) row.reason = String(body.reason).trim();
    if (body.notes !== undefined) row.notes = String(body.notes);
    if (body.status !== undefined) {
      if (
        !["SCHEDULED", "COMPLETED", "CANCELLED", "MISSED"].includes(
          String(body.status),
        )
      )
        throw new ValidationError("Follow-up status is invalid");
      const status = body.status as FollowUpStatus;
      row.statusHistory.push({
        from: row.status,
        to: status,
        changedAt: new Date(),
        changedBy: doctorUserId,
      });
      row.status = status;
    }
    return this.records.saveFollowUp(row);
  }
  listDoctorFollowUps(clinicId: string, doctorUserId: string) {
    return this.records.followUps({ clinicId, doctorUserId }, "asc");
  }
  listClinicFollowUps(clinicId: string) {
    return this.records.followUps({ clinicId }, "asc");
  }
}

import { executeUseCase } from "./execute-use-case.ts";
export const createClinicalFollowUpUseCases = (
  service: ClinicalFollowUpsService,
) => ({
  listFollowUps: executeUseCase(service.listFollowUps.bind(service)),
  patientForDoctorConsultation: executeUseCase(
    service.patientForDoctorConsultation.bind(service),
  ),
  getFollowUp: executeUseCase(service.getFollowUp.bind(service)),
  createFollowUp: executeUseCase(service.createFollowUp.bind(service)),
  updateFollowUp: executeUseCase(service.updateFollowUp.bind(service)),
  listDoctorFollowUps: executeUseCase(
    service.listDoctorFollowUps.bind(service),
  ),
  listClinicFollowUps: executeUseCase(
    service.listClinicFollowUps.bind(service),
  ),
});
