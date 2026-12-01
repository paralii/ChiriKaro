import type { Request, Response, NextFunction } from "express";
import { HttpStatus } from "@presentation/http/http-status.enum.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { ValidationError } from "@shared/errors/index.ts";
import { MESSAGES } from "@shared/constants/messages.constants.ts";

import type { IGetDoctorOnboardingUseCase } from "@application/interfaces/use-cases/doctor/IGetDoctorOnboardingUseCase.ts";
import type { IUpdateDoctorOnboardingUseCase } from "@application/interfaces/use-cases/doctor/IUpdateDoctorOnboardingUseCase.ts";
import type { IUploadDoctorDocumentUseCase } from "@application/interfaces/use-cases/doctor/IUploadDoctorDocumentUseCase.ts";
import type { IGetDoctorDocumentUseCase } from "@application/interfaces/use-cases/doctor/IGetDoctorDocumentUseCase.ts";
import type { IDeleteDoctorDocumentUseCase } from "@application/interfaces/use-cases/doctor/IDeleteDoctorDocumentUseCase.ts";
import type { ISubmitDoctorVerificationUseCase } from "@application/interfaces/use-cases/doctor/ISubmitDoctorVerificationUseCase.ts";
import type { IGetDoctorConsultationFeeUseCase } from "@application/interfaces/use-cases/doctor/IGetDoctorConsultationFeeUseCase.ts";
import type { IGetDoctorAvailabilityUseCase } from "@application/interfaces/use-cases/doctor/IGetDoctorAvailabilityUseCase.ts";
import type { IConfigureDoctorAvailabilityUseCase } from "@application/interfaces/use-cases/doctor/IConfigureDoctorAvailabilityUseCase.ts";
import type { IGenerateDoctorAvailabilitySlotsUseCase } from "@application/interfaces/use-cases/doctor/IGenerateDoctorAvailabilitySlotsUseCase.ts";
import type { IListDoctorFeeChangeRequestsUseCase } from "@application/interfaces/use-cases/doctor/IListDoctorFeeChangeRequestsUseCase.ts";
import type { IRequestDoctorFeeChangeUseCase } from "@application/interfaces/use-cases/doctor/IRequestDoctorFeeChangeUseCase.ts";
import type { DoctorOnboardingStep } from "@application/dto/doctor/doctor-onboarding.dto.ts";
import type { IListDoctorLeavesUseCase } from "@application/interfaces/use-cases/doctor/IListDoctorLeavesUseCase.ts";
import type { ICreateDoctorLeaveUseCase } from "@application/interfaces/use-cases/doctor/ICreateDoctorLeaveUseCase.ts";
import type { IDeleteDoctorLeaveUseCase } from "@application/interfaces/use-cases/doctor/IDeleteDoctorLeaveUseCase.ts";

export class DoctorController {
  constructor(
    private readonly _getOnboardingUseCase: IGetDoctorOnboardingUseCase,
    private readonly _updateOnboardingUseCase: IUpdateDoctorOnboardingUseCase,
    private readonly _uploadDocumentUseCase: IUploadDoctorDocumentUseCase,
    private readonly _getDocumentUseCase: IGetDoctorDocumentUseCase,
    private readonly _deleteDocumentUseCase: IDeleteDoctorDocumentUseCase,
    private readonly _submitVerificationUseCase: ISubmitDoctorVerificationUseCase,
    private readonly _getConsultationFeeUseCase: IGetDoctorConsultationFeeUseCase,
    private readonly _getAvailabilityUseCase: IGetDoctorAvailabilityUseCase,
    private readonly _configureAvailabilityUseCase: IConfigureDoctorAvailabilityUseCase,
    private readonly _generateAvailabilitySlotsUseCase: IGenerateDoctorAvailabilitySlotsUseCase,
    private readonly _listDoctorFeeChangeRequestsUseCase: IListDoctorFeeChangeRequestsUseCase,
    private readonly _requestDoctorFeeChangeUseCase: IRequestDoctorFeeChangeUseCase,
    private readonly _listDoctorLeavesUseCase: IListDoctorLeavesUseCase,
    private readonly _createDoctorLeaveUseCase: ICreateDoctorLeaveUseCase,
    private readonly _deleteDoctorLeaveUseCase: IDeleteDoctorLeaveUseCase,
  ) {}

  getOnboarding = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._getOnboardingUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
      );
      ApiResponse.success(
        res,
        MESSAGES.response.doctorOnboardingRetrieved,
        result,
      );
    } catch (error) {
      next(error);
    }
  };

  updateOnboarding = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const step = req.params.step;
      if (
        typeof step !== "string" ||
        !["basic", "professional", "practice"].includes(step)
      ) {
        throw new ValidationError(
          MESSAGES.request.onboardingStepMustBeBasicProfessionalOrPractice,
        );
      }
      const result = await this._updateOnboardingUseCase.execute({
        userId: req.user!.sub,
        clinicId: req.user!.clinicId!,
        step: step as DoctorOnboardingStep,
        updates: req.body,
      });
      ApiResponse.success(res, MESSAGES.response.doctorOnboardingSaved, result);
    } catch (error) {
      next(error);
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
      const result = await this._uploadDocumentUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
        documentType,
        req.body,
        req.header("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "",
      );
      ApiResponse.created(
        res,
        MESSAGES.response.doctorDocumentUploaded,
        result,
      );
    } catch (error) {
      next(error);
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
      const result = await this._getDocumentUseCase.execute(
        req.user!.sub,
        documentType,
      );
      res.status(HttpStatus.OK).type(result.contentType).send(result.content);
    } catch (error) {
      next(error);
    }
  };

  deleteDocument = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const documentType = req.params.documentType;
      if (typeof documentType !== "string")
        throw new ValidationError(MESSAGES.request.documentTypeRequired);
      const result = await this._deleteDocumentUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
        documentType,
      );
      ApiResponse.success(res, MESSAGES.response.doctorDocumentRemoved, result);
    } catch (error) {
      next(error);
    }
  };

  getVerification = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._getOnboardingUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
      );
      ApiResponse.success(
        res,
        MESSAGES.response.doctorVerificationStatusRetrieved,
        result,
      );
    } catch (error) {
      next(error);
    }
  };

  submitVerification = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._submitVerificationUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
      );
      ApiResponse.success(
        res,
        MESSAGES.response.doctorProfileSubmitted,
        result,
      );
    } catch (error) {
      next(error);
    }
  };

  getConsultationFee = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._getConsultationFeeUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
      );
      ApiResponse.success(
        res,
        MESSAGES.response.doctorConsultationFeeRetrieved,
        result,
      );
    } catch (error) {
      next(error);
    }
  };

  listFeeChangeRequests = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._listDoctorFeeChangeRequestsUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
      );
      ApiResponse.success(
        res,
        MESSAGES.response.feeChangeRequestsRetrieved,
        result,
      );
    } catch (error) {
      next(error);
    }
  };

  requestFeeChange = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._requestDoctorFeeChangeUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
        {
          requestedFee: req.body?.requestedFee,
          reason: req.body?.reason,
        },
      );
      ApiResponse.created(
        res,
        MESSAGES.response.feeChangeRequestSubmitted,
        result,
      );
    } catch (error) {
      next(error);
    }
  };

  getAvailability = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._getAvailabilityUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
      );
      ApiResponse.success(
        res,
        MESSAGES.response.doctorAvailabilityRetrieved,
        result,
      );
    } catch (error) {
      next(error);
    }
  };

  configureAvailability = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._configureAvailabilityUseCase.execute({
        userId: req.user!.sub,
        clinicId: req.user!.clinicId!,
        updates: req.body,
      });
      ApiResponse.success(
        res,
        MESSAGES.response.doctorAvailabilityUpdated,
        result,
      );
    } catch (error) {
      next(error);
    }
  };

  generateAvailabilitySlots = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._generateAvailabilitySlotsUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
      );
      ApiResponse.success(
        res,
        MESSAGES.response.doctorAvailabilitySlotsGenerated,
        result,
      );
    } catch (error) {
      next(error);
    }
  };

  listLeaves = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const leaves = await this._listDoctorLeavesUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
      );
      ApiResponse.success(res, MESSAGES.response.doctorLeaveRetrieved, leaves);
    } catch (error) {
      next(error);
    }
  };

  createLeave = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const leaves = await this._createDoctorLeaveUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
        req.body,
      );
      ApiResponse.created(res, MESSAGES.response.doctorLeaveSaved, leaves);
    } catch (error) {
      next(error);
    }
  };

  deleteLeave = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const startDate = req.params.startDate;
      if (typeof startDate !== "string")
        throw new ValidationError(MESSAGES.request.startdateIsRequired);
      const leaves = await this._deleteDoctorLeaveUseCase.execute(
        req.user!.sub,
        req.user!.clinicId!,
        startDate,
      );
      ApiResponse.success(res, MESSAGES.response.doctorLeaveRemoved, leaves);
    } catch (error) {
      next(error);
    }
  };
}
