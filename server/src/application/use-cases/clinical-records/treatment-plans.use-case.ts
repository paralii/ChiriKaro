import type { IClinicalRecordsRepository } from "@application/interfaces/repositories/IClinicalRecordsRepository.ts";
import type { TreatmentPlanRecord } from "@domain/entities/clinical-record.entity.ts";
import type { IQueueClinicContext } from "@application/interfaces/services/IQueueClinicContext.ts";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";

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

type TreatmentPlanRepository = Pick<
  IClinicalRecordsRepository,
  | "consultation"
  | "plans"
  | "planForPatient"
  | "planForClinic"
  | "createPlan"
  | "savePlan"
  | "deleteDraftPlan"
>;

export class TreatmentPlansService {
  constructor(private readonly records: TreatmentPlanRepository, private readonly context?: IQueueClinicContext) {}
  async listPlans(filter: {
    patientUserId?: string;
    clinicId?: string;
    doctorUserId?: string;
  }) {
    const rows = await this.records.plans(filter);
    if (!filter.patientUserId) return rows;
    return Promise.all(rows.map(async (row) => {
      const consultation = await this.records.consultation(row.consultationId, row.clinicId);
      const [clinic, doctor] = this.context ? await Promise.all([
        this.context.getOperationalClinic(row.clinicId).catch(() => null),
        this.context.getVerifiedDoctor(row.clinicId, row.doctorUserId).catch(() => null),
      ]) : [null, null];
      return {
        ...row,
        visitDate: consultation?.visitDetails.localDate ?? null,
        clinicName: clinic?.name ?? '',
        doctorName: doctor ? `${doctor.firstName} ${doctor.lastName}`.trim() : '',
        estimatedTotal: row.procedures.reduce(
          (sum, p) => sum + (p.estimatedCost ?? 0),
          0,
        ),
      };
    }));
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

import { executeUseCase } from "./execute-use-case.ts";
export const createTreatmentPlanUseCases = (
  service: TreatmentPlansService,
) => ({
  listPlans: executeUseCase(service.listPlans.bind(service)),
  getPatientPlan: executeUseCase(service.getPatientPlan.bind(service)),
  patientPlanDecision: executeUseCase(
    service.patientPlanDecision.bind(service),
  ),
  createPlan: executeUseCase(service.createPlan.bind(service)),
  listDoctorPlans: executeUseCase(service.listDoctorPlans.bind(service)),
  listClinicPlans: executeUseCase(service.listClinicPlans.bind(service)),
  updatePlan: executeUseCase(service.updatePlan.bind(service)),
  deletePlan: executeUseCase(service.deletePlan.bind(service)),
  submitPlan: executeUseCase(service.submitPlan.bind(service)),
  revisePlan: executeUseCase(service.revisePlan.bind(service)),
  transitionPlan: executeUseCase(service.transitionPlan.bind(service)),
});
