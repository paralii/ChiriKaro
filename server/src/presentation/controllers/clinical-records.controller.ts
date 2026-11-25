import type { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import { ConsultationModel } from "@infrastructure/database/mongodb/models/ConsultationModel.ts";
import { FollowUpModel } from "@infrastructure/database/mongodb/models/FollowUpModel.ts";
import { TreatmentPlanModel } from "@infrastructure/database/mongodb/models/TreatmentPlanModel.ts";
import { ClinicModel } from "@infrastructure/database/mongodb/models/ClinicModel.ts";
import { ApiResponse } from "@shared/utils/ApiResponse.ts";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { Role } from "@domain/value-objects/Role.ts";
import type { PatientHealthRecordUseCase } from "@application/use-cases/patient/patient-health-record.use-case.ts";

const FALLBACK_TIME_ZONE = "Asia/Kolkata";
function validatePlanInput(input: unknown): {
  title?: string;
  diagnosis?: string;
  procedures?: Array<{
    procedure: string;
    affectedTeeth: string[];
    estimatedCost: number | null;
    requiredSessions: number | null;
    instructions: string;
  }>;
} {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new ValidationError("Treatment plan data must be an object");
  const value = input as Record<string, unknown>;
  const result: ReturnType<typeof validatePlanInput> = {};
  if (value.title !== undefined) {
    if (
      typeof value.title !== "string" ||
      !value.title.trim() ||
      value.title.length > 200
    )
      throw new ValidationError(
        "Treatment plan title is required and must be at most 200 characters",
      );
    result.title = value.title.trim();
  }
  if (value.diagnosis !== undefined) {
    if (typeof value.diagnosis !== "string" || value.diagnosis.length > 4000)
      throw new ValidationError(
        "Diagnosis must be text of at most 4000 characters",
      );
    result.diagnosis = value.diagnosis.trim();
  }
  if (value.procedures !== undefined) {
    if (!Array.isArray(value.procedures) || value.procedures.length > 100)
      throw new ValidationError(
        "Procedures must be a list of at most 100 entries",
      );
    result.procedures = value.procedures.map((entry) => {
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
        teeth.some((tooth) => typeof tooth !== "string" || tooth.length > 20)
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
  const targetLabel = `${date}T${time}`;
  const targetDate = new Date(`${targetLabel}:00Z`);
  if (
    Number.isNaN(targetDate.getTime()) ||
    targetDate.toISOString().slice(0, 16) !== targetLabel
  )
    throw new ValidationError("Follow-up date or time is invalid");
  const guess = new Date(`${date}T${time}:00Z`);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(guess);
  const values = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const normalized = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
  );
  const target = Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
    Number(time.slice(0, 2)),
    Number(time.slice(3, 5)),
  );
  const result = new Date(guess.getTime() + target - normalized);
  if (Number.isNaN(result.getTime()))
    throw new ValidationError("Scheduled date and time are invalid");
  const resolved = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(result);
  const resolvedValues = Object.fromEntries(
    resolved.map((part) => [part.type, part.value]),
  );
  if (
    `${resolvedValues.year}-${resolvedValues.month}-${resolvedValues.day}T${resolvedValues.hour}:${resolvedValues.minute}` !==
    targetLabel
  )
    throw new ValidationError(
      "That local time does not exist in the clinic timezone",
    );
  return result;
}
export class ClinicalRecordsController {
  constructor(private readonly healthRecords?: PatientHealthRecordUseCase) {}
  listHealthRecords = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (!this.healthRecords || !req.user?.sub)
        throw new BadRequestError("Patient identity is required");
      ApiResponse.success(
        res,
        "Health records retrieved",
        await this.healthRecords.list(req.user.sub),
      );
    } catch (e) {
      next(e);
    }
  };
  uploadHealthRecord = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (!this.healthRecords || !req.user?.sub || !Buffer.isBuffer(req.body))
        throw new BadRequestError("Health record upload is invalid");
      ApiResponse.created(
        res,
        "Health record uploaded",
        await this.healthRecords.upload(
          req.user.sub,
          req.get("X-File-Name") ?? "",
          req.get("Content-Type") ?? "",
          req.body,
          req.get("X-Health-Record-Category"),
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  readHealthRecord = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (
        !this.healthRecords ||
        !req.user?.sub ||
        typeof req.params.recordId !== "string"
      )
        throw new BadRequestError("Health record is invalid");
      const file = await this.healthRecords.read(
        req.user.sub,
        req.params.recordId,
      );
      res.setHeader("Content-Type", file.contentType);
      res.setHeader(
        "Content-Disposition",
        `${req.query.download === "true" ? "attachment" : "inline"}; filename="${file.fileName.replace(/["\\\r\n]/g, "_")}"`,
      );
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, no-store");
      res.send(file.content);
    } catch (e) {
      next(e);
    }
  };
  private async consultation(id: string, clinicId: string, doctorId?: string) {
    if (!Types.ObjectId.isValid(id))
      throw new BadRequestError("Consultation identity is invalid");
    const query = ConsultationModel.findOne({ _id: id, clinicId });
    const record = await query.exec();
    if (!record) throw new NotFoundError("Consultation");
    if (doctorId && record.doctorUserId.toString() !== doctorId)
      throw new ForbiddenError(
        "Doctors can only access their own consultations",
      );
    return record;
  }
  listFollowUps = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const now = Date.now();
      const rows = await FollowUpModel.find({ patientUserId: req.user!.sub })
        .sort({ scheduledAt: -1 })
        .lean()
        .exec();
      ApiResponse.success(
        res,
        "Follow-ups retrieved",
        rows.map((row) => ({
          ...row,
          timing:
            row.status !== "SCHEDULED"
              ? "HISTORICAL"
              : row.scheduledAt.getTime() < now
                ? "OVERDUE"
                : "UPCOMING",
        })),
      );
    } catch (e) {
      next(e);
    }
  };
  getFollowUp = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const row = await FollowUpModel.findOne({
        _id: String(req.params.followUpId ?? ""),
        patientUserId: req.user!.sub,
      })
        .lean()
        .exec();
      if (!row) throw new NotFoundError("Follow-up");
      ApiResponse.success(res, "Follow-up retrieved", row);
    } catch (e) {
      next(e);
    }
  };
  listPlans = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rows = await TreatmentPlanModel.find({
        patientUserId: req.user!.sub,
      })
        .sort({ createdAt: -1 })
        .lean()
        .exec();
      ApiResponse.success(
        res,
        "Treatment plans retrieved",
        rows.map((row) => ({
          ...row,
          estimatedTotal: row.procedures.reduce(
            (sum, p) => sum + (p.estimatedCost ?? 0),
            0,
          ),
        })),
      );
    } catch (e) {
      next(e);
    }
  };
  getPatientPlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const row = await TreatmentPlanModel.findOne({
        _id: String(req.params.planId ?? ""),
        patientUserId: req.user!.sub,
      })
        .lean()
        .exec();
      if (!row) throw new NotFoundError("Treatment plan");
      ApiResponse.success(res, "Treatment plan retrieved", {
        ...row,
        estimatedTotal: row.procedures.reduce(
          (sum, p) => sum + (p.estimatedCost ?? 0),
          0,
        ),
      });
    } catch (e) {
      next(e);
    }
  };
  patientPlanDecision = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const row = await TreatmentPlanModel.findOne({
        _id: String(req.params.planId ?? ""),
        patientUserId: req.user!.sub,
        status: "PENDING_APPROVAL",
      }).exec();
      if (!row) throw new NotFoundError("Pending treatment plan");
      const decision = req.body?.decision;
      if (decision !== "APPROVED" && decision !== "REJECTED")
        throw new ValidationError("Decision must be APPROVED or REJECTED");
      row.status = decision;
      row.approvalHistory.push({
        decision,
        actorUserId: new Types.ObjectId(req.user!.sub),
        note:
          typeof req.body?.note === "string"
            ? req.body.note.slice(0, 1000)
            : "",
        at: new Date(),
      });
      await row.save();
      ApiResponse.success(res, "Treatment plan decision recorded", row);
    } catch (e) {
      next(e);
    }
  };
  createFollowUp = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clinicId = String(req.user!.clinicId ?? "");
      const consultation = await this.consultation(
        String(req.params.consultationId ?? ""),
        clinicId,
        req.user!.sub,
      );
      const clinic = await ClinicModel.findById(clinicId).lean().exec();
      const timeZone = clinic?.timeZone || FALLBACK_TIME_ZONE;
      const scheduledAt = req.body?.scheduledAt
        ? new Date(req.body.scheduledAt)
        : localDateTime(req.body?.date, req.body?.time, timeZone);
      if (!Number.isFinite(scheduledAt.getTime()))
        throw new ValidationError("Scheduled date and time are invalid");
      const reason =
        typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
      if (!reason) throw new ValidationError("Follow-up reason is required");
      const row = await FollowUpModel.create({
        clinicId,
        consultationId: consultation._id,
        patientUserId: consultation.patientUserId,
        patientName: consultation.patientNameSnapshot,
        doctorUserId: req.user!.sub,
        scheduledAt,
        timeZone,
        reason,
        notes: req.body?.notes ?? "",
      });
      ApiResponse.created(res, "Follow-up created", row);
    } catch (e) {
      next(e);
    }
  };
  updateFollowUp = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const row = await FollowUpModel.findOne({
        _id: String(req.params.followUpId ?? ""),
        clinicId: String(req.user!.clinicId ?? ""),
        doctorUserId: req.user!.sub,
      }).exec();
      if (!row) throw new NotFoundError("Follow-up");
      if (req.body?.date || req.body?.time || req.body?.scheduledAt) {
        const date = req.body?.scheduledAt
          ? new Date(req.body.scheduledAt)
          : localDateTime(
              req.body.date,
              req.body.time,
              row.timeZone || FALLBACK_TIME_ZONE,
            );
        if (!Number.isFinite(date.getTime()))
          throw new ValidationError("Scheduled date and time are invalid");
        row.rescheduleHistory.push({
          from: row.scheduledAt,
          to: date,
          changedAt: new Date(),
          changedBy: new Types.ObjectId(req.user!.sub),
        });
        row.scheduledAt = date;
      }
      if (req.body?.reason !== undefined)
        row.reason = String(req.body.reason).trim();
      if (req.body?.notes !== undefined) row.notes = String(req.body.notes);
      if (req.body?.status !== undefined) {
        const nextStatus = req.body.status;
        if (
          !["SCHEDULED", "COMPLETED", "CANCELLED", "MISSED"].includes(
            nextStatus,
          )
        )
          throw new ValidationError("Follow-up status is invalid");
        row.statusHistory.push({
          from: row.status,
          to: nextStatus,
          changedAt: new Date(),
          changedBy: new Types.ObjectId(req.user!.sub),
        });
        row.status = nextStatus as
          "SCHEDULED" | "COMPLETED" | "CANCELLED" | "MISSED";
      }
      await row.save();
      ApiResponse.success(res, "Follow-up updated", row);
    } catch (e) {
      next(e);
    }
  };
  listDoctorFollowUps = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const rows = await FollowUpModel.find({
        clinicId: String(req.user!.clinicId ?? ""),
        doctorUserId: req.user!.sub,
      })
        .sort({ scheduledAt: 1 })
        .lean()
        .exec();
      ApiResponse.success(res, "Follow-ups retrieved", rows);
    } catch (e) {
      next(e);
    }
  };
  listClinicFollowUps = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const rows = await FollowUpModel.find({
        clinicId: String(req.user!.clinicId ?? ""),
      })
        .sort({ scheduledAt: 1 })
        .lean()
        .exec();
      ApiResponse.success(res, "Clinic follow-ups retrieved", rows);
    } catch (e) {
      next(e);
    }
  };
  createPlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clinicId = String(req.user!.clinicId ?? "");
      const consultation = await this.consultation(
        String(req.params.consultationId ?? ""),
        clinicId,
        req.user!.sub,
      );
      const input = validatePlanInput(req.body);
      if (!input.title)
        throw new ValidationError("Treatment plan title is required");
      const row = await TreatmentPlanModel.create({
        clinicId,
        consultationId: consultation._id,
        patientUserId: consultation.patientUserId,
        patientName: consultation.patientNameSnapshot,
        doctorUserId: req.user!.sub,
        title: input.title,
        diagnosis: input.diagnosis ?? "",
        procedures: input.procedures ?? [],
        status: "DRAFT",
      });
      ApiResponse.created(res, "Treatment plan created", row);
    } catch (e) {
      next(e);
    }
  };
  doctorPlans = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rows = await TreatmentPlanModel.find({
        clinicId: String(req.user!.clinicId ?? ""),
        doctorUserId: req.user!.sub,
      })
        .sort({ createdAt: -1 })
        .lean()
        .exec();
      ApiResponse.success(res, "Treatment plans retrieved", rows);
    } catch (e) {
      next(e);
    }
  };
  listClinicPlans = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rows = await TreatmentPlanModel.find({
        clinicId: String(req.user!.clinicId ?? ""),
      })
        .sort({ createdAt: -1 })
        .lean()
        .exec();
      ApiResponse.success(res, "Clinic treatment plans retrieved", rows);
    } catch (e) {
      next(e);
    }
  };
  updatePlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const row = await TreatmentPlanModel.findOne({
        _id: String(req.params.planId ?? ""),
        clinicId: String(req.user!.clinicId ?? ""),
        doctorUserId: req.user!.sub,
      }).exec();
      if (!row) throw new NotFoundError("Treatment plan");
      if (row.status !== "DRAFT")
        throw new ForbiddenError(
          "Only draft plans may be edited; create a revised version instead",
        );
      const input = validatePlanInput(req.body);
      if (input.title !== undefined) row.title = input.title;
      if (input.diagnosis !== undefined) row.diagnosis = input.diagnosis;
      if (input.procedures !== undefined) row.procedures = input.procedures;
      await row.save();
      ApiResponse.success(res, "Treatment plan updated", row);
    } catch (e) {
      next(e);
    }
  };
  deletePlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const row = await TreatmentPlanModel.findOneAndDelete({
        _id: String(req.params.planId ?? ""),
        clinicId: String(req.user!.clinicId ?? ""),
        doctorUserId: req.user!.sub,
        status: "DRAFT",
      }).exec();
      if (!row) throw new NotFoundError("Draft treatment plan");
      ApiResponse.success(res, "Draft treatment plan deleted");
    } catch (e) {
      next(e);
    }
  };
  submitPlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const row = await TreatmentPlanModel.findOne({
        _id: String(req.params.planId ?? ""),
        clinicId: String(req.user!.clinicId ?? ""),
        doctorUserId: req.user!.sub,
        status: "DRAFT",
      }).exec();
      if (!row) throw new NotFoundError("Draft treatment plan");
      row.status = "PENDING_APPROVAL";
      await row.save();
      ApiResponse.success(res, "Treatment plan submitted", row);
    } catch (e) {
      next(e);
    }
  };
  revisePlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const old = await TreatmentPlanModel.findOne({
        _id: String(req.params.planId ?? ""),
        clinicId: String(req.user!.clinicId ?? ""),
        doctorUserId: req.user!.sub,
      })
        .lean()
        .exec();
      if (
        !old ||
        !["APPROVED", "REJECTED", "IN_PROGRESS", "COMPLETED"].includes(
          old.status,
        )
      )
        throw new NotFoundError("Revisable treatment plan");
      const input = validatePlanInput(req.body);
      const row = await TreatmentPlanModel.create({
        clinicId: old.clinicId,
        consultationId: old.consultationId,
        patientUserId: old.patientUserId,
        patientName: old.patientName,
        doctorUserId: old.doctorUserId,
        title: input.title ?? old.title,
        diagnosis: input.diagnosis ?? old.diagnosis,
        procedures: input.procedures ?? old.procedures,
        status: "DRAFT",
        previousVersionId: old._id,
        version: old.version + 1,
      });
      ApiResponse.created(res, "Revised treatment plan created", row);
    } catch (e) {
      next(e);
    }
  };
  transitionPlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const row = await TreatmentPlanModel.findOne({
        _id: String(req.params.planId ?? ""),
        clinicId: String(req.user!.clinicId ?? ""),
      }).exec();
      if (!row) throw new NotFoundError("Treatment plan");
      if (![Role.CLINIC_ADMIN, Role.STAFF].includes(req.user!.role as Role))
        throw new ForbiddenError(
          "Only clinic personnel can record treatment consent or manage treatment status",
        );
      const status = req.body?.status;
      if (status === "APPROVED" && row.status === "PENDING_APPROVAL") {
        if (row.patientUserId)
          throw new ForbiddenError(
            "Registered patient approval must be recorded by the patient",
          );
        const note =
          typeof req.body?.note === "string" ? req.body.note.trim() : "";
        if (!note)
          throw new ValidationError("Documented patient consent is required");
        row.status = "APPROVED";
        row.approvalHistory.push({
          decision: "CONSENT_RECORDED",
          actorUserId: new Types.ObjectId(req.user!.sub),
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
      await row.save();
      ApiResponse.success(res, "Treatment plan status updated", row);
    } catch (e) {
      next(e);
    }
  };
}
