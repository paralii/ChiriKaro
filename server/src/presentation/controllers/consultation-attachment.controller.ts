import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import type { IConsultationUseCase } from "@application/interfaces/use-cases/consultation/IConsultationUseCase.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class ConsultationAttachmentController {
  constructor(private readonly useCase: IConsultationUseCase) {}

  upload = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.consultationId;
      if (
        !req.user?.clinicId ||
        typeof id !== "string" ||
        !Buffer.isBuffer(req.body)
      )
        throw new BadRequestError(
          MESSAGES.request.consultationAttachmentIsInvalid,
        );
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
      ApiResponse.created(
        res,
        MESSAGES.response.consultationAttachmentUploaded,
        result,
      );
    } catch (e) {
      next(e);
    }
  };

  read = async (req: Request, res: Response, next: NextFunction) => {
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

  delete = async (req: Request, res: Response, next: NextFunction) => {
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
