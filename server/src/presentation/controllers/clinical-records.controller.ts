import type { NextFunction, Request, Response } from "express";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError } from "@shared/errors/index.ts";
import type { PatientHealthRecordUseCase } from "@application/use-cases/patient/patient-health-record.use-case.ts";
import type { ClinicalRecordsUseCase } from "@application/use-cases/clinical-records/clinical-records.use-case.ts";

export class ClinicalRecordsController {
  constructor(
    private readonly healthRecords: PatientHealthRecordUseCase,
    private readonly records: ClinicalRecordsUseCase,
  ) {}
  listHealthRecords = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (!req.user?.sub)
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
      if (!req.user?.sub || !Buffer.isBuffer(req.body))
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
      if (!req.user?.sub || typeof req.params.recordId !== "string")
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
  listFollowUps = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        "Follow-ups retrieved",
        await this.records.listFollowUps(req.user!.sub),
      );
    } catch (e) {
      next(e);
    }
  };
  getFollowUp = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        "Follow-up retrieved",
        await this.records.getFollowUp(
          String(req.params.followUpId ?? ""),
          req.user!.sub,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  listPlans = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        "Treatment plans retrieved",
        await this.records.listPlans({ patientUserId: req.user!.sub }),
      );
    } catch (e) {
      next(e);
    }
  };
  getPatientPlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        "Treatment plan retrieved",
        await this.records.getPatientPlan(
          String(req.params.planId ?? ""),
          req.user!.sub,
        ),
      );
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
      ApiResponse.success(
        res,
        "Treatment plan decision recorded",
        await this.records.patientPlanDecision(
          String(req.params.planId ?? ""),
          req.user!.sub,
          req.body ?? {},
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  createFollowUp = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.created(
        res,
        "Follow-up created",
        await this.records.createFollowUp({
          consultationId: String(req.params.consultationId ?? ""),
          clinicId: String(req.user!.clinicId ?? ""),
          doctorUserId: req.user!.sub,
          body: req.body ?? {},
        }),
      );
    } catch (e) {
      next(e);
    }
  };
  updateFollowUp = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        "Follow-up updated",
        await this.records.updateFollowUp(
          String(req.params.followUpId ?? ""),
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
          req.body ?? {},
        ),
      );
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
      ApiResponse.success(
        res,
        "Follow-ups retrieved",
        await this.records.listDoctorFollowUps(
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
        ),
      );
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
      ApiResponse.success(
        res,
        "Clinic follow-ups retrieved",
        await this.records.listClinicFollowUps(
          String(req.user!.clinicId ?? ""),
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  createPlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.created(
        res,
        "Treatment plan created",
        await this.records.createPlan(
          String(req.params.consultationId ?? ""),
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
          req.body,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  doctorPlans = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        "Treatment plans retrieved",
        await this.records.listDoctorPlans(
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  listClinicPlans = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        "Clinic treatment plans retrieved",
        await this.records.listClinicPlans(String(req.user!.clinicId ?? "")),
      );
    } catch (e) {
      next(e);
    }
  };
  updatePlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        "Treatment plan updated",
        await this.records.updatePlan(
          String(req.params.planId ?? ""),
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
          req.body,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  deletePlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.records.deletePlan(
        String(req.params.planId ?? ""),
        String(req.user!.clinicId ?? ""),
        req.user!.sub,
      );
      ApiResponse.success(res, "Draft treatment plan deleted");
    } catch (e) {
      next(e);
    }
  };
  submitPlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        "Treatment plan submitted",
        await this.records.submitPlan(
          String(req.params.planId ?? ""),
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  revisePlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.created(
        res,
        "Revised treatment plan created",
        await this.records.revisePlan(
          String(req.params.planId ?? ""),
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
          req.body,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  transitionPlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        "Treatment plan status updated",
        await this.records.transitionPlan(
          String(req.params.planId ?? ""),
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
          req.user!.role,
          req.body ?? {},
        ),
      );
    } catch (e) {
      next(e);
    }
  };
}
