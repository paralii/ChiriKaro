import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import { BadRequestError } from "@shared/errors/index.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import type { AIAssistanceUseCase } from "@application/use-cases/consultation/ai-assistance.use-case.ts";

export class AIAssistanceController {
  constructor(private readonly useCase: AIAssistanceUseCase) {}
  symptomAnalysis = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (
        !req.user?.clinicId ||
        !req.user.sub ||
        typeof req.params.consultationId !== "string"
      )
        throw new BadRequestError(MESSAGES.request.consultationIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.aiSymptomSuggestionsGenerated,
        await this.useCase.symptomAnalysis(
          req.params.consultationId,
          req.user.clinicId,
          req.user.sub,
          req.body?.consultationData,
        ),
      );
    } catch (error) {
      next(error);
    }
  };
  patientBrief = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (
        !req.user?.clinicId ||
        !req.user.sub ||
        typeof req.params.consultationId !== "string"
      )
        throw new BadRequestError(MESSAGES.request.consultationIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.aiPatientBriefGenerated,
        await this.useCase.patientBrief(
          req.params.consultationId,
          req.user.clinicId,
          req.user.sub,
        ),
      );
    } catch (error) {
      next(error);
    }
  };
  insights = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (
        !req.user?.clinicId ||
        !req.user.sub ||
        typeof req.params.consultationId !== "string"
      )
        throw new BadRequestError(MESSAGES.request.consultationIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.aiPatientInsightsGenerated,
        await this.useCase.insights(
          req.params.consultationId,
          req.user.clinicId,
          req.user.sub,
        ),
      );
    } catch (error) {
      next(error);
    }
  };
  freshness = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (
        !req.user?.clinicId ||
        !req.user.sub ||
        typeof req.params.consultationId !== "string"
      )
        throw new BadRequestError(MESSAGES.request.consultationIsRequired);
      const feature = req.params.feature;
      if (
        feature !== "symptoms" &&
        feature !== "brief" &&
        feature !== "insights"
      )
        throw new BadRequestError(MESSAGES.request.aiFeatureIsInvalid);
      const input =
        feature === "symptoms" ? req.body?.consultationData : undefined;
      const result = await this.useCase.freshness(
        feature,
        req.params.consultationId,
        req.user.clinicId,
        req.user.sub,
        req.body?.inputFingerprint,
        input,
      );
      ApiResponse.success(
        res,
        MESSAGES.response.aiResultFreshnessChecked,
        result,
      );
    } catch (error) {
      next(error);
    }
  };
}
