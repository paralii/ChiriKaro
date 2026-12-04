import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import type { IConsultationUseCase } from "@application/interfaces/use-cases/consultation/IConsultationUseCase.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class ConsultationController {
  constructor(private readonly useCase: IConsultationUseCase) {}

  open = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const queueEntryId = req.params.queueEntryId;
      if (!req.user?.clinicId || typeof queueEntryId !== "string")
        throw new BadRequestError(MESSAGES.request.queueEntryIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.consultationOpened,
        await this.useCase.open(queueEntryId, req.user.clinicId, req.user.sub),
      );
    } catch (e) {
      next(e);
    }
  };

  get = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.consultationId;
      if (!req.user?.clinicId || typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.consultationIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.consultationRetrieved,
        await this.useCase.get(id, req.user.clinicId, req.user.sub),
      );
    } catch (e) {
      next(e);
    }
  };

  save = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.consultationId;
      if (!req.user?.clinicId || typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.consultationIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.consultationSaved,
        await this.useCase.save(
          id,
          req.user.clinicId,
          req.user.sub,
          req.user.sub,
          req.body?.data,
          req.body?.medicalHistorySnapshot,
        ),
      );
    } catch (e) {
      next(e);
    }
  };

  finalize = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.consultationId;
      if (!req.user?.clinicId || typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.consultationIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.consultationFinalized,
        await this.useCase.finalize(
          id,
          req.user.clinicId,
          req.user.sub,
          req.user.sub,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
}
