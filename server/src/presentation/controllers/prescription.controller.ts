import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import type { IConsultationUseCase } from "@application/interfaces/use-cases/consultation/IConsultationUseCase.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class PrescriptionController {
  constructor(private readonly useCase: IConsultationUseCase) {}

  private sendPdf(
    res: Response,
    next: NextFunction,
    stream: NodeJS.ReadableStream,
    id: string,
  ): void {
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="prescription-${id}.pdf"`,
    );
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("X-Content-Type-Options", "nosniff");
    stream.on("error", (error) => {
      if (res.headersSent) res.destroy(error);
      else next(error);
    });
    stream.pipe(res);
  }

  patientPdf = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.consultationId;
      if (!req.user?.sub || typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.prescriptionIsRequired);
      this.sendPdf(
        res,
        next,
        await this.useCase.patientPrescriptionPdf(id, req.user.sub),
        id,
      );
    } catch (e) {
      next(e);
    }
  };

  doctorPdf = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.consultationId;
      if (!req.user?.clinicId || typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.prescriptionIsRequired);
      this.sendPdf(
        res,
        next,
        await this.useCase.doctorPrescriptionPdf(
          id,
          req.user.clinicId,
          req.user.sub,
        ),
        id,
      );
    } catch (e) {
      next(e);
    }
  };

  listForPatient = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.sub)
        throw new BadRequestError(MESSAGES.request.patientIdentityIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.patientPrescriptionsRetrieved,
        await this.useCase.listPatientPrescriptions(req.user.sub),
      );
    } catch (e) {
      next(e);
    }
  };
}
