import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError } from "@shared/errors/index.ts";
import type { IListPatientHealthRecordsUseCase } from "@application/interfaces/use-cases/patient/IListPatientHealthRecordsUseCase.ts";
import type { IUploadPatientHealthRecordUseCase } from "@application/interfaces/use-cases/patient/IUploadPatientHealthRecordUseCase.ts";
import type { IReadPatientHealthRecordUseCase } from "@application/interfaces/use-cases/patient/IReadPatientHealthRecordUseCase.ts";
import type { IRemovePatientHealthRecordUseCase } from "@application/interfaces/use-cases/patient/IRemovePatientHealthRecordUseCase.ts";
import type { createClinicalFollowUpUseCases } from "@application/use-cases/clinical-records/clinical-follow-ups.use-case.ts";

export class PatientHealthRecordController {
  constructor(
    private readonly listUseCase: IListPatientHealthRecordsUseCase,
    private readonly uploadUseCase: IUploadPatientHealthRecordUseCase,
    private readonly readUseCase: IReadPatientHealthRecordUseCase,
    private readonly removeUseCase: IRemovePatientHealthRecordUseCase,
    private readonly followUps: ReturnType<
      typeof createClinicalFollowUpUseCases
    >,
  ) {}

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.sub)
        throw new BadRequestError(MESSAGES.request.patientIdentityIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.healthRecordsRetrieved,
        await this.listUseCase.execute(req.user.sub),
      );
    } catch (e) {
      next(e);
    }
  };

  listForConsultation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const patientId =
        await this.followUps.patientForDoctorConsultation.execute(
          String(req.params.consultationId ?? ""),
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
        );
      ApiResponse.success(
        res,
        MESSAGES.response.healthRecordsRetrieved,
        patientId ? await this.listUseCase.execute(patientId) : [],
      );
    } catch (e) {
      next(e);
    }
  };

  readForConsultation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const patientId =
        await this.followUps.patientForDoctorConsultation.execute(
          String(req.params.consultationId ?? ""),
          String(req.user!.clinicId ?? ""),
          req.user!.sub,
        );
      if (!patientId || typeof req.params.recordId !== "string")
        throw new BadRequestError(MESSAGES.request.healthRecordIsInvalid);
      await this.sendRecord(req, res, patientId, req.params.recordId);
    } catch (e) {
      next(e);
    }
  };

  upload = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.sub || !Buffer.isBuffer(req.body))
        throw new BadRequestError(MESSAGES.request.healthRecordUploadIsInvalid);
      ApiResponse.created(
        res,
        MESSAGES.response.healthRecordUploaded,
        await this.uploadUseCase.execute(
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

  read = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.sub || typeof req.params.recordId !== "string")
        throw new BadRequestError(MESSAGES.request.healthRecordIsInvalid);
      await this.sendRecord(req, res, req.user.sub, req.params.recordId);
    } catch (e) {
      next(e);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.sub || typeof req.params.recordId !== "string")
        throw new BadRequestError(MESSAGES.request.healthRecordIsInvalid);
      await this.removeUseCase.execute(req.user.sub, req.params.recordId);
      ApiResponse.success(res, MESSAGES.response.healthRecordRemoved);
    } catch (e) {
      next(e);
    }
  };

  private async sendRecord(
    req: Request,
    res: Response,
    patientId: string,
    recordId: string,
  ) {
    const file = await this.readUseCase.execute(patientId, recordId);
    res.setHeader("Content-Type", file.contentType);
    res.setHeader(
      "Content-Disposition",
      `${req.query.download === "true" ? "attachment" : "inline"}; filename="${file.fileName.replace(/["\\\r\n]/g, "_")}"`,
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.send(file.content);
  }
}
