import type { Request, Response, NextFunction } from "express";
import { HttpStatus } from "@presentation/http/http-status.enum.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { ValidationError } from "@shared/errors/index.ts";
import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { IUpdateDoctorConsultationFeeUseCase } from "@application/interfaces/use-cases/doctor/IUpdateDoctorConsultationFeeUseCase.ts";
import type { IListClinicDoctorSpecializationsUseCase } from "@application/interfaces/use-cases/clinic/IListClinicDoctorSpecializationsUseCase.ts";
import type { IUpdateClinicDoctorSpecializationsUseCase } from "@application/interfaces/use-cases/clinic/IUpdateClinicDoctorSpecializationsUseCase.ts";
import type { IListClinicDoctorSchedulesUseCase } from "@application/interfaces/use-cases/clinic/IListClinicDoctorSchedulesUseCase.ts";
import type { IConfigureClinicDoctorWorkingHoursUseCase } from "@application/interfaces/use-cases/doctor/IConfigureClinicDoctorWorkingHoursUseCase.ts";
import type { IListPendingDoctorVerificationsUseCase } from "@application/interfaces/use-cases/doctor/IListPendingDoctorVerificationsUseCase.ts";
import type { IGetDoctorVerificationDetailsUseCase } from "@application/interfaces/use-cases/doctor/IGetDoctorVerificationDetailsUseCase.ts";
import type { IApproveDoctorVerificationUseCase } from "@application/interfaces/use-cases/doctor/IApproveDoctorVerificationUseCase.ts";
import type { IRejectDoctorVerificationUseCase } from "@application/interfaces/use-cases/doctor/IRejectDoctorVerificationUseCase.ts";
import type { IGetClinicDoctorDocumentUseCase } from "@application/interfaces/use-cases/doctor/IGetClinicDoctorDocumentUseCase.ts";
import type { IListPendingDoctorFeeChangeRequestsUseCase } from "@application/interfaces/use-cases/doctor/IListPendingDoctorFeeChangeRequestsUseCase.ts";
import type { IReviewDoctorFeeChangeRequestUseCase } from "@application/interfaces/use-cases/doctor/IReviewDoctorFeeChangeRequestUseCase.ts";

export class ClinicDoctorManagementController {
  constructor(
    private readonly updateFee: IUpdateDoctorConsultationFeeUseCase,
    private readonly specializations: IListClinicDoctorSpecializationsUseCase,
    private readonly updateSpecializations: IUpdateClinicDoctorSpecializationsUseCase,
    private readonly schedules: IListClinicDoctorSchedulesUseCase,
    private readonly updateWorkingHours: IConfigureClinicDoctorWorkingHoursUseCase,
    private readonly pendingVerifications: IListPendingDoctorVerificationsUseCase,
    private readonly verificationDetails: IGetDoctorVerificationDetailsUseCase,
    private readonly approve: IApproveDoctorVerificationUseCase,
    private readonly reject: IRejectDoctorVerificationUseCase,
    private readonly doctorDocument: IGetClinicDoctorDocumentUseCase,
    private readonly _listPendingDoctorFeeChangeRequestsUseCase: IListPendingDoctorFeeChangeRequestsUseCase,
    private readonly _reviewDoctorFeeChangeRequestUseCase: IReviewDoctorFeeChangeRequestUseCase,
  ) {}
  updateConsultationFee = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const doctorId = req.params.doctorId;
      if (typeof doctorId !== "string")
        throw new ValidationError(MESSAGES.request.doctorIdRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.doctorConsultationFeeUpdated,
        await this.updateFee.execute({
          doctorId,
          clinicId: req.user!.clinicId!,
          consultationFee: req.body?.consultationFee,
        }),
      );
    } catch (e) {
      next(e);
    }
  };
  listDoctorFeeChangeRequests = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.pendingFeeChangeRequestsRetrieved,
        await this._listPendingDoctorFeeChangeRequestsUseCase.execute(
          req.user!.clinicId!,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  reviewDoctorFeeChangeRequest = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { doctorId, requestId } = req.params;
      if (typeof doctorId !== "string" || typeof requestId !== "string")
        throw new ValidationError(MESSAGES.request.doctorAndRequestRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.feeChangeRequestReviewed,
        await this._reviewDoctorFeeChangeRequestUseCase.execute({
          doctorId,
          requestId,
          clinicId: req.user!.clinicId!,
          reviewerId: req.user!.sub,
          decision: req.body?.decision,
          reason: req.body?.reason,
        }),
      );
    } catch (e) {
      next(e);
    }
  };
  listDoctorSpecializations = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.clinicDoctorSpecializationsRetrieved,
        await this.specializations.execute(req.user!.clinicId!),
      );
    } catch (e) {
      next(e);
    }
  };
  updateDoctorSpecializations = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const doctorId = req.params.doctorId;
      if (typeof doctorId !== "string")
        throw new ValidationError(MESSAGES.request.doctorIdRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.doctorSpecializationsUpdated,
        await this.updateSpecializations.execute({
          clinicId: req.user!.clinicId!,
          doctorId,
          specializations: req.body?.specializations,
        }),
      );
    } catch (e) {
      next(e);
    }
  };
  listDoctorSchedules = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.clinicDoctorSchedulesRetrieved,
        await this.schedules.execute(req.user!.clinicId!),
      );
    } catch (e) {
      next(e);
    }
  };
  updateDoctorWorkingHours = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const doctorId = req.params.doctorId;
      if (typeof doctorId !== "string")
        throw new ValidationError(MESSAGES.request.doctorIdRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.doctorWorkingHoursUpdated,
        await this.updateWorkingHours.executeForClinicAdmin({
          clinicId: req.user!.clinicId!,
          doctorId,
          workingHours: req.body?.workingHours,
        }),
      );
    } catch (e) {
      next(e);
    }
  };
  listPendingVerifications = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.pendingDoctorVerificationsRetrieved,
        await this.pendingVerifications.execute(req.user!.clinicId!),
      );
    } catch (e) {
      next(e);
    }
  };
  getVerificationDetails = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const doctorId = req.params.doctorId;
      if (typeof doctorId !== "string")
        throw new ValidationError(MESSAGES.request.doctorIdRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.doctorVerificationDetailsRetrieved,
        await this.verificationDetails.execute(doctorId, req.user!.clinicId!),
      );
    } catch (e) {
      next(e);
    }
  };
  approveVerification = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const doctorId = req.params.doctorId;
      if (typeof doctorId !== "string")
        throw new ValidationError(MESSAGES.request.doctorIdRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.doctorProfileApproved,
        await this.approve.execute(doctorId, req.user!.clinicId!),
      );
    } catch (e) {
      next(e);
    }
  };
  rejectVerification = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const doctorId = req.params.doctorId;
      if (typeof doctorId !== "string")
        throw new ValidationError(MESSAGES.request.doctorIdRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.doctorProfileRejected,
        await this.reject.execute(
          doctorId,
          req.user!.clinicId!,
          req.body?.reason,
        ),
      );
    } catch (e) {
      next(e);
    }
  };
  getClinicDoctorDocument = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { doctorId, documentType } = req.params;
      if (typeof doctorId !== "string" || typeof documentType !== "string")
        throw new ValidationError(
          MESSAGES.request.doctorAndDocumentTypeRequired,
        );
      const file = await this.doctorDocument.execute(
        doctorId,
        req.user!.clinicId!,
        documentType,
      );
      res.status(HttpStatus.OK).type(file.contentType).send(file.content);
    } catch (e) {
      next(e);
    }
  };
}
