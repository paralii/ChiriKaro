import type { NextFunction, Request, Response } from "express";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import type { RecommendDoctorsUseCase } from "@application/use-cases/patient/recommend-doctors.use-case.ts";
export class PatientDoctorRecommendationsController {
  constructor(private readonly recommend: RecommendDoctorsUseCase) {}
  execute = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.success(
        res,
        "Available doctor suggestions generated",
        await this.recommend.execute(req.body),
      );
    } catch (error) {
      next(error);
    }
  };
}
