import type { IClinicalRecordsRepository } from "@application/interfaces/repositories/IClinicalRecordsRepository.ts";
import type { IClinicRepository } from "@application/interfaces/repositories/IClinicRepository.ts";
import type {
  FollowUpStatus,
  TreatmentPlanRecord,
} from "@domain/entities/clinical-record.entity.ts";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";

const FALLBACK_TIME_ZONE = "Asia/Kolkata";
type PlanInput = {
  title?: string;
  diagnosis?: string;
  procedures?: TreatmentPlanRecord["procedures"];
};
function validatePlanInput(input: unknown): PlanInput {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new ValidationError("Treatment plan data must be an object");
  const v = input as Record<string, unknown>;
  const result: PlanInput = {};
  if (v.title !== undefined) {
    if (typeof v.title !== "string" || !v.title.trim() || v.title.length > 200)
      throw new ValidationError(
        "Treatment plan title is required and must be at most 200 characters",
      );
    result.title = v.title.trim();
  }
  if (v.diagnosis !== undefined) {
    if (typeof v.diagnosis !== "string" || v.diagnosis.length > 4000)
      throw new ValidationError(
        "Diagnosis must be text of at most 4000 characters",
      );
    result.diagnosis = v.diagnosis.trim();
  }
  if (v.procedures !== undefined) {
    if (!Array.isArray(v.procedures) || v.procedures.length > 100)
      throw new ValidationError(
        "Procedures must be a list of at most 100 entries",
      );
    result.procedures = v.procedures.map((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        throw new ValidationError("Each procedure must be an object");
      const p = entry as Record<string, unknown>;
      if (
        typeof p.procedure !== "string" ||
        !p.procedure.trim() ||
        p.procedure.length > 500
      )
        throw new ValidationError(
          "Procedure name is required and must be at most 500 characters",
        );
      const teeth = p.affectedTeeth ?? [];
      if (
        !Array.isArray(teeth) ||
        teeth.some((t) => typeof t !== "string" || t.length > 20)
      )
        throw new ValidationError(
          "Affected teeth must be a list of text values",
        );
      const cost =
        p.estimatedCost == null || p.estimatedCost === ""
          ? null
          : Number(p.estimatedCost);
      const sessions =
        p.requiredSessions == null || p.requiredSessions === ""
          ? null
          : Number(p.requiredSessions);
      if (cost !== null && (!Number.isFinite(cost) || cost < 0))
        throw new ValidationError("Estimated cost must be non-negative");
      if (
        sessions !== null &&
        (!Number.isSafeInteger(sessions) || sessions < 1)
      )
        throw new ValidationError(
          "Required sessions must be a positive whole number",
        );
      if (
        typeof (p.instructions ?? "") !== "string" ||
        String(p.instructions ?? "").length > 4000
      )
        throw new ValidationError(
          "Procedure instructions must be at most 4000 characters",
        );
      return {
        procedure: p.procedure.trim(),
        affectedTeeth: teeth as string[],
        estimatedCost: cost,
        requiredSessions: sessions,
        instructions: String(p.instructions ?? "").trim(),
      };
    });
  }
  return result;
}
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
export class ClinicalRecordsUseCase {
  constructor(
    private readonly records: IClinicalRecordsRepository,
    private readonly clinics: IClinicRepository,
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
    const consultation = await this.records.consultation(consultationId, clinicId);
    if (!consultation) throw new NotFoundError("Consultation");
    if (consultation.doctorUserId !== doctorUserId)
      throw new ForbiddenError("Doctors can only access their own consultations");
    if (consultation.status !== "IN_PROGRESS")
      throw new ForbiddenError("Patient health records are available during active consultations only");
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
  async listPlans(filter: {
    patientUserId?: string;
    clinicId?: string;
    doctorUserId?: string;
  }) {
    const rows = await this.records.plans(filter);
    return filter.patientUserId
      ? rows.map((row) => ({
          ...row,
          estimatedTotal: row.procedures.reduce(
            (sum, p) => sum + (p.estimatedCost ?? 0),
            0,
          ),
        }))
      : rows;
  }
  async getPatientPlan(id: string, patientUserId: string) {
    const row = await this.records.planForPatient(id, patientUserId);
    if (!row) throw new NotFoundError("Treatment plan");
    return {
      ...row,
      estimatedTotal: row.procedures.reduce(
        (sum, p) => sum + (p.estimatedCost ?? 0),
        0,
      ),
    };
  }
  async patientPlanDecision(
    id: string,
    patientUserId: string,
    body: Record<string, unknown>,
  ) {
    const row = await this.records.planForPatient(id, patientUserId);
    if (!row || row.status !== "PENDING_APPROVAL")
      throw new NotFoundError("Pending treatment plan");
    if (body.decision !== "APPROVED" && body.decision !== "REJECTED")
      throw new ValidationError("Decision must be APPROVED or REJECTED");
    row.status = body.decision;
    row.approvalHistory.push({
      decision: body.decision,
      actorUserId: patientUserId,
      note: typeof body.note === "string" ? body.note.slice(0, 1000) : "",
      at: new Date(),
    });
    return this.records.savePlan(row);
  }
  async createPlan(
    consultationId: string,
    clinicId: string,
    doctorUserId: string,
    body: unknown,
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
    const input = validatePlanInput(body);
    if (!input.title)
      throw new ValidationError("Treatment plan title is required");
    return this.records.createPlan({
      clinicId,
      consultationId: consultation.id,
      patientUserId: consultation.patientUserId,
      patientName: consultation.patientNameSnapshot,
      doctorUserId,
      title: input.title,
      diagnosis: input.diagnosis ?? "",
      procedures: input.procedures ?? [],
    });
  }
  listDoctorPlans(clinicId: string, doctorUserId: string) {
    return this.records.plans({ clinicId, doctorUserId });
  }
  listClinicPlans(clinicId: string) {
    return this.records.plans({ clinicId });
  }
  async updatePlan(
    id: string,
    clinicId: string,
    doctorUserId: string,
    body: unknown,
  ) {
    const row = await this.records.planForClinic(id, clinicId, doctorUserId);
    if (!row) throw new NotFoundError("Treatment plan");
    if (row.status !== "DRAFT")
      throw new ForbiddenError(
        "Only draft plans may be edited; create a revised version instead",
      );
    const input = validatePlanInput(body);
    if (input.title !== undefined) row.title = input.title;
    if (input.diagnosis !== undefined) row.diagnosis = input.diagnosis;
    if (input.procedures !== undefined) row.procedures = input.procedures;
    return this.records.savePlan(row);
  }
  async deletePlan(id: string, clinicId: string, doctorUserId: string) {
    if (!(await this.records.deleteDraftPlan(id, clinicId, doctorUserId)))
      throw new NotFoundError("Draft treatment plan");
  }
  async submitPlan(id: string, clinicId: string, doctorUserId: string) {
    const row = await this.records.planForClinic(id, clinicId, doctorUserId);
    if (!row || row.status !== "DRAFT")
      throw new NotFoundError("Draft treatment plan");
    row.status = "PENDING_APPROVAL";
    return this.records.savePlan(row);
  }
  async revisePlan(
    id: string,
    clinicId: string,
    doctorUserId: string,
    body: unknown,
  ) {
    const old = await this.records.planForClinic(id, clinicId, doctorUserId);
    if (
      !old ||
      !["APPROVED", "REJECTED", "IN_PROGRESS", "COMPLETED"].includes(old.status)
    )
      throw new NotFoundError("Revisable treatment plan");
    const input = validatePlanInput(body);
    return this.records.createPlan({
      clinicId: old.clinicId,
      consultationId: old.consultationId,
      patientUserId: old.patientUserId,
      patientName: old.patientName,
      doctorUserId: old.doctorUserId,
      title: input.title ?? old.title,
      diagnosis: input.diagnosis ?? old.diagnosis,
      procedures: input.procedures ?? old.procedures,
      previousVersionId: old.id,
      version: old.version + 1,
    });
  }
  async transitionPlan(
    id: string,
    clinicId: string,
    actorUserId: string,
    role: string,
    body: Record<string, unknown>,
  ) {
    const row = await this.records.planForClinic(id, clinicId);
    if (!row) throw new NotFoundError("Treatment plan");
    if (role !== "CLINIC_ADMIN" && role !== "STAFF")
      throw new ForbiddenError(
        "Only clinic personnel can record treatment consent or manage treatment status",
      );
    const status = body.status;
    if (status === "APPROVED" && row.status === "PENDING_APPROVAL") {
      if (row.patientUserId)
        throw new ForbiddenError(
          "Registered patient approval must be recorded by the patient",
        );
      const note = typeof body.note === "string" ? body.note.trim() : "";
      if (!note)
        throw new ValidationError("Documented patient consent is required");
      row.status = "APPROVED";
      row.approvalHistory.push({
        decision: "CONSENT_RECORDED",
        actorUserId,
        note,
        at: new Date(),
      });
    } else if (
      (row.status === "APPROVED" && status === "IN_PROGRESS") ||
      (row.status === "IN_PROGRESS" && status === "COMPLETED")
    )
      row.status = status;
    else
      throw new ValidationError(
        "Treatment plan status transition is not allowed",
      );
    return this.records.savePlan(row);
  }
}
