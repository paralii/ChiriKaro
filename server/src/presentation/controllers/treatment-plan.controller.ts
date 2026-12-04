import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import type { createTreatmentPlanUseCases } from "@application/use-cases/clinical-records/treatment-plans.use-case.ts";

export class TreatmentPlanController {
  constructor(
    private readonly plans: ReturnType<typeof createTreatmentPlanUseCases>,
  ) {}
  listPatient = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.treatmentPlansRetrieved,
        await this.plans.listPlans.execute({ patientUserId: req.user!.sub }),
      );
    } catch (e) {
      next(e);
    }
  };
  getPatient = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.treatmentPlanRetrieved,
        await this.plans.getPatientPlan.execute(
          String(req.params.planId ?? ""),
          req.user!.sub,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  decidePatient = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.treatmentPlanDecisionRecorded,
        await this.plans.patientPlanDecision.execute(
          String(req.params.planId ?? ""),
          req.user!.sub,
          req.body ?? {},
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.created(
        res,
        MESSAGES.response.treatmentPlanCreated,
        await this.plans.createPlan.execute(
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
  listDoctor = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.treatmentPlansRetrieved,
        await this.plans.listDoctorPlans.execute(
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  listClinic = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.clinicTreatmentPlansRetrieved,
        await this.plans.listClinicPlans.execute(
          String(req.user!.clinicId ?? ""),
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.treatmentPlanUpdated,
        await this.plans.updatePlan.execute(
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
  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.plans.deletePlan.execute(
        String(req.params.planId ?? ""),
        String(req.user!.clinicId ?? ""),
        req.user!.sub,
      );
      ApiResponse.success(res, MESSAGES.response.draftTreatmentPlanDeleted);
    } catch (e) {
      next(e);
    }
  };
  submit = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.treatmentPlanSubmitted,
        await this.plans.submitPlan.execute(
          String(req.params.planId ?? ""),
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  revise = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.created(
        res,
        MESSAGES.response.revisedTreatmentPlanCreated,
        await this.plans.revisePlan.execute(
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
  transition = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.treatmentPlanStatusUpdated,
        await this.plans.transitionPlan.execute(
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
