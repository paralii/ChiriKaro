import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import type { createClinicalFollowUpUseCases } from "@application/use-cases/clinical-records/clinical-follow-ups.use-case.ts";

export class ClinicalFollowUpController {
  constructor(
    private readonly followUps: ReturnType<
      typeof createClinicalFollowUpUseCases
    >,
  ) {}
  listPatient = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.followUpsRetrieved,
        await this.followUps.listFollowUps.execute(req.user!.sub),
      );
    } catch (e) {
      next(e);
    }
  };
  getPatient = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.followUpRetrieved,
        await this.followUps.getFollowUp.execute(
          String(req.params.followUpId ?? ""),
          req.user!.sub,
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
        MESSAGES.response.followUpCreated,
        await this.followUps.createFollowUp.execute({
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
  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.followUpUpdated,
        await this.followUps.updateFollowUp.execute(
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
  listDoctor = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.followUpsRetrieved,
        await this.followUps.listDoctorFollowUps.execute(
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
        MESSAGES.response.clinicFollowUpsRetrieved,
        await this.followUps.listClinicFollowUps.execute(
          String(req.user!.clinicId ?? ""),
        ),
      );
    } catch (e) {
      next(e);
    }
  };
}
