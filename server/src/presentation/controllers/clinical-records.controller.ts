import { MESSAGES } from "@shared/constants/messages.constants.ts";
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
        throw new BadRequestError(MESSAGES.request.patientIdentityIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.healthRecordsRetrieved,
        await this.healthRecords.list(req.user.sub),
      );
    } catch (e) {
      next(e);
    }
  };
  listConsultationHealthRecords = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const patientUserId = await this.records.patientForDoctorConsultation(
        String(req.params.consultationId ?? ""),
        String(req.user!.clinicId ?? ""),
        req.user!.sub,
      );
      ApiResponse.success(
        res,
        MESSAGES.response.healthRecordsRetrieved,
        patientUserId ? await this.healthRecords.list(patientUserId) : [],
      );
    } catch (e) {
      next(e);
    }
  };
  readConsultationHealthRecord = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const patientUserId = await this.records.patientForDoctorConsultation(
        String(req.params.consultationId ?? ""),
        String(req.user!.clinicId ?? ""),
        req.user!.sub,
      );
      if (!patientUserId || typeof req.params.recordId !== "string")
        throw new BadRequestError(MESSAGES.request.healthRecordIsInvalid);
      const file = await this.healthRecords.read(patientUserId, req.params.recordId);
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
  uploadHealthRecord = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (!req.user?.sub || !Buffer.isBuffer(req.body))
        throw new BadRequestError(MESSAGES.request.healthRecordUploadIsInvalid);
      ApiResponse.created(
        res,
        MESSAGES.response.healthRecordUploaded,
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
        throw new BadRequestError(MESSAGES.request.healthRecordIsInvalid);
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
  removeHealthRecord = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (!req.user?.sub || typeof req.params.recordId !== "string")
        throw new BadRequestError(MESSAGES.request.healthRecordIsInvalid);
      await this.healthRecords.remove(req.user.sub, req.params.recordId);
      ApiResponse.success(res, MESSAGES.response.healthRecordRemoved);
    } catch (e) {
      next(e);
    }
  };
  listFollowUps = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.followUpsRetrieved,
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
        MESSAGES.response.followUpRetrieved,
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
        MESSAGES.response.treatmentPlansRetrieved,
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
        MESSAGES.response.treatmentPlanRetrieved,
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
        MESSAGES.response.treatmentPlanDecisionRecorded,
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
        MESSAGES.response.followUpCreated,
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
        MESSAGES.response.followUpUpdated,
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
        MESSAGES.response.followUpsRetrieved,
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
        MESSAGES.response.clinicFollowUpsRetrieved,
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
        MESSAGES.response.treatmentPlanCreated,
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
        MESSAGES.response.treatmentPlansRetrieved,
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
        MESSAGES.response.clinicTreatmentPlansRetrieved,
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
        MESSAGES.response.treatmentPlanUpdated,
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
      ApiResponse.success(res, MESSAGES.response.draftTreatmentPlanDeleted);
    } catch (e) {
      next(e);
    }
  };
  submitPlan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.treatmentPlanSubmitted,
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
        MESSAGES.response.revisedTreatmentPlanCreated,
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
        MESSAGES.response.treatmentPlanStatusUpdated,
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
