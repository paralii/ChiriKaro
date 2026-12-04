import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import type { IConsultationUseCase } from "@application/interfaces/use-cases/consultation/IConsultationUseCase.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class PatientMedicalHistoryController {
  constructor(private readonly useCase: IConsultationUseCase) {}

  history = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.patientUserId;
      if (!req.user?.clinicId || typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.patientIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.patientConsultationsRetrieved,
        await this.useCase.listPatient(id, req.user.clinicId, req.user.sub),
      );
    } catch (e) {
      next(e);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.patientUserId;
      if (!req.user?.clinicId || typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.patientIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.medicalHistoryUpdated,
        await this.useCase.updateMedicalHistory(
          id,
          req.user.clinicId,
          req.user.sub,
          req.user.sub,
          req.body,
        ),
      );
    } catch (e) {
      next(e);
    }
  };

  get = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.patientUserId;
      if (!req.user?.clinicId || typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.patientIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.medicalHistoryRetrieved,
        await this.useCase.getMedicalHistory(
          id,
          req.user.clinicId,
          req.user.sub,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
}
