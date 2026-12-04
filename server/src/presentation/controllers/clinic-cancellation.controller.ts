import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import type { IListClinicCancellationsUseCase } from "@application/interfaces/use-cases/clinic/IListClinicCancellationsUseCase.ts";
import type { IReviewClinicCancellationUseCase } from "@application/interfaces/use-cases/clinic/IReviewClinicCancellationUseCase.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError, ForbiddenError } from "@shared/errors/index.ts";
export class ClinicCancellationController {
  constructor(
    private readonly listClinicCancellations: IListClinicCancellationsUseCase,
    private readonly reviewClinicCancellationUseCase: IReviewClinicCancellationUseCase,
  ) {}

  clinicCancellations = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.listClinicCancellations)
        throw new Error("Cancellation listing service is unavailable");
      if (!req.user!.clinicId)
        throw new ForbiddenError(MESSAGES.request.accountIsNotLinkedToAClinic);
      ApiResponse.success(
        res,
        "Pending cancellations retrieved",
        await this.listClinicCancellations.execute(req.user!.clinicId),
      );
    } catch (error) {
      next(error);
    }
  };

  reviewClinicCancellation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.reviewClinicCancellationUseCase)
        throw new Error("Cancellation review service is unavailable");
      if (!req.user!.clinicId)
        throw new ForbiddenError(MESSAGES.request.accountIsNotLinkedToAClinic);
      const body = req.body as { status?: unknown; reason?: unknown };
      if (body.status !== "APPROVED" && body.status !== "REJECTED")
        throw new BadRequestError(
          "Cancellation status must be APPROVED or REJECTED",
        );
      if (body.reason !== undefined && typeof body.reason !== "string")
        throw new BadRequestError("Review reason must be text");
      ApiResponse.success(
        res,
        "Cancellation review recorded",
        await this.reviewClinicCancellationUseCase.execute({
          appointmentId: String(req.params.appointmentId),
          clinicId: req.user!.clinicId,
          actorId: req.user!.sub,
          status: body.status,
          ...(typeof body.reason === "string" ? { reason: body.reason } : {}),
        }),
      );
    } catch (error) {
      next(error);
    }
  };
}
