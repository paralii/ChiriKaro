import type { Request, Response, NextFunction } from "express";
import { HttpStatus } from "@presentation/http/http-status.enum.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { ValidationError } from "@shared/errors/index.ts";
import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { IRegisterClinicUseCase } from "@application/interfaces/use-cases/clinic/IRegisterClinicUseCase.ts";
import type { IGetClinicProfileUseCase } from "@application/interfaces/use-cases/clinic/IGetClinicProfileUseCase.ts";
import type { IUpdateClinicProfileUseCase } from "@application/interfaces/use-cases/clinic/IUpdateClinicProfileUseCase.ts";
import type { IGetClinicDashboardUseCase } from "@application/interfaces/use-cases/clinic/IGetClinicDashboardUseCase.ts";
import type { IUpdateClinicSetupUseCase } from "@application/interfaces/use-cases/clinic/IUpdateClinicSetupUseCase.ts";
import type { ISubmitClinicSetupUseCase } from "@application/interfaces/use-cases/clinic/ISubmitClinicSetupUseCase.ts";
import type { IUploadClinicDocumentUseCase } from "@application/interfaces/use-cases/clinic/IUploadClinicDocumentUseCase.ts";
import type { IGetClinicDocumentUseCase } from "@application/interfaces/use-cases/clinic/IGetClinicDocumentUseCase.ts";

export class ClinicController {
  constructor(
    private readonly _registerClinicUseCase: IRegisterClinicUseCase,
    private readonly _getClinicProfileUseCase: IGetClinicProfileUseCase,
    private readonly _updateClinicProfileUseCase: IUpdateClinicProfileUseCase,
    private readonly _getClinicDashboardUseCase: IGetClinicDashboardUseCase,
    private readonly _updateClinicSetupUseCase: IUpdateClinicSetupUseCase,
    private readonly _submitClinicSetupUseCase: ISubmitClinicSetupUseCase,
    private readonly _uploadClinicDocumentUseCase: IUploadClinicDocumentUseCase,
    private readonly _getClinicDocumentUseCase: IGetClinicDocumentUseCase,
  ) {}
  register = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { message, ...data } = await this._registerClinicUseCase.execute(
        req.body,
      );
      ApiResponse.created(res, message, data);
    } catch (e) {
      next(e);
    }
  };
  getProfile = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.clinicProfileRetrieved,
        await this._getClinicProfileUseCase.execute(req.user!.clinicId!),
      );
    } catch (e) {
      next(e);
    }
  };
  updateProfile = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.clinicProfileUpdated,
        await this._updateClinicProfileUseCase.execute({
          clinicId: req.user!.clinicId!,
          updates: req.body,
        }),
      );
    } catch (e) {
      next(e);
    }
  };
  getDashboard = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.clinicDashboardRetrieved,
        await this._getClinicDashboardUseCase.execute(req.user!.clinicId!),
      );
    } catch (e) {
      next(e);
    }
  };
  updateSetup = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.clinicSetupUpdated,
        await this._updateClinicSetupUseCase.execute(
          req.user!.clinicId!,
          req.body,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  uploadDocument = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!Buffer.isBuffer(req.body))
        throw new ValidationError(
          MESSAGES.request.uploadTheDocumentAsARawPDFJPEGOrPNGBody,
        );
      const documentType = req.query.documentType;
      if (typeof documentType !== "string")
        throw new ValidationError(MESSAGES.request.documentTypeRequired);
      ApiResponse.created(
        res,
        MESSAGES.response.clinicDocumentUploaded,
        await this._uploadClinicDocumentUseCase.execute(
          req.user!.clinicId!,
          documentType,
          req.body,
          req.header("content-type") ?? "",
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  getDocument = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const documentType = req.params.documentType;
      if (typeof documentType !== "string")
        throw new ValidationError(MESSAGES.request.documentTypeRequired);
      const file = await this._getClinicDocumentUseCase.execute(
        req.user!.clinicId!,
        documentType,
      );
      res.status(HttpStatus.OK).type(file.contentType).send(file.content);
    } catch (e) {
      next(e);
    }
  };
  submitSetup = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.clinicSetupSubmitted,
        await this._submitClinicSetupUseCase.execute(req.user!.clinicId!),
      );
    } catch (e) {
      next(e);
    }
  };
}
