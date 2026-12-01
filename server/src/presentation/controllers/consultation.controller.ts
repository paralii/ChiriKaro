import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import type { IConsultationUseCase } from "@application/interfaces/use-cases/consultation/IConsultationUseCase.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class ConsultationController {
  constructor(private readonly useCase: IConsultationUseCase) {}
  private sendPrescriptionPdf(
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
  patientPrescriptionPdf = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const id = req.params.consultationId;
      if (!req.user?.sub || typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.prescriptionIsRequired);
      const stream = await this.useCase.patientPrescriptionPdf(
        id,
        req.user.sub,
      );
      this.sendPrescriptionPdf(res, next, stream, id);
    } catch (e) {
      next(e);
    }
  };
  doctorPrescriptionPdf = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const id = req.params.consultationId;
      if (!req.user?.clinicId || typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.prescriptionIsRequired);
      const stream = await this.useCase.doctorPrescriptionPdf(
        id,
        req.user.clinicId,
        req.user.sub,
      );
      this.sendPrescriptionPdf(res, next, stream, id);
    } catch (e) {
      next(e);
    }
  };
  patientPrescriptions = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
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
  updateHistory = async (req: Request, res: Response, next: NextFunction) => {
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
  getMedicalHistory = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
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
  upload = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.consultationId;
      if (
        !req.user?.clinicId ||
        typeof id !== "string" ||
        !Buffer.isBuffer(req.body)
      )
        throw new BadRequestError(MESSAGES.request.consultationAttachmentIsInvalid);
      const result = await this.useCase.addAttachment(
        id,
        req.user.clinicId,
        req.user.sub,
        req.user.sub,
        req.get("X-File-Name") ?? "attachment",
        req.get("Content-Type") ?? "",
        req.body,
        req.get("X-Attachment-Category") ?? "SUPPORTING_DOCUMENT",
      );
      ApiResponse.created(res, MESSAGES.response.consultationAttachmentUploaded, result);
    } catch (e) {
      next(e);
    }
  };
  readAttachment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { consultationId, attachmentId } = req.params;
      if (
        !req.user?.clinicId ||
        typeof consultationId !== "string" ||
        typeof attachmentId !== "string"
      )
        throw new BadRequestError(MESSAGES.request.attachmentIsInvalid);
      const file = await this.useCase.readAttachment(
        consultationId,
        req.user.clinicId,
        req.user.sub,
        attachmentId,
      );
      res.setHeader("Content-Type", file.contentType);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${file.fileName.replace(/["\\\r\n]/g, "_")}"`,
      );
      res.setHeader("Cache-Control", "private, no-store");
      res.send(file.content);
    } catch (e) {
      next(e);
    }
  };
  deleteAttachment = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { consultationId, attachmentId } = req.params;
      if (
        !req.user?.clinicId ||
        typeof consultationId !== "string" ||
        typeof attachmentId !== "string"
      )
        throw new BadRequestError(MESSAGES.request.attachmentIsInvalid);
      await this.useCase.deleteAttachment(
        consultationId,
        req.user.clinicId,
        req.user.sub,
        attachmentId,
      );
      ApiResponse.success(res, MESSAGES.response.consultationAttachmentDeleted);
    } catch (e) {
      next(e);
    }
  };
}
