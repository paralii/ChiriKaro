import type { NextFunction, Request, Response } from "express";
import { MESSAGES } from "@shared/constants/messages.constants.ts";
import { ValidationError } from "@shared/errors/index.ts";
import { HttpStatus } from "@presentation/http/http-status.enum.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";

import type { ClinicListQueryDTO } from "@application/dto/super-admin/clinic-management.dto.ts";
import type { IListClinicsUseCase } from "@application/interfaces/use-cases/super-admin/IListClinicsUseCase.ts";
import type { IGetClinicDetailsUseCase } from "@application/interfaces/use-cases/super-admin/IGetClinicDetailsUseCase.ts";
import type { IUpdateClinicStatusUseCase } from "@application/interfaces/use-cases/super-admin/IUpdateClinicStatusUseCase.ts";
import type { IGetSuperAdminStatisticsUseCase } from "@application/interfaces/use-cases/super-admin/IGetSuperAdminStatisticsUseCase.ts";
import type { IGetClinicDocumentUseCase } from "@application/interfaces/use-cases/clinic/IGetClinicDocumentUseCase.ts";
import type { IListPatientsUseCase } from "@application/interfaces/use-cases/super-admin/IListPatientsUseCase.ts";
import type { IUpdatePatientStatusUseCase } from "@application/interfaces/use-cases/super-admin/IUpdatePatientStatusUseCase.ts";
import type { IGetPatientDetailsUseCase } from "@application/interfaces/use-cases/super-admin/IGetPatientDetailsUseCase.ts";
import type { IListDoctorsUseCase } from "@application/interfaces/use-cases/super-admin/IListDoctorsUseCase.ts";
import type { IGetDoctorDetailsUseCase } from "@application/interfaces/use-cases/super-admin/IGetDoctorDetailsUseCase.ts";
import type { DoctorListQueryDTO } from "@application/dto/super-admin/clinic-management.dto.ts";

export class SuperAdminController {
  constructor(
    private readonly _listClinicsUseCase: IListClinicsUseCase,
    private readonly _getClinicDetailsUseCase: IGetClinicDetailsUseCase,
    private readonly _updateClinicStatusUseCase: IUpdateClinicStatusUseCase,
    private readonly _getStatisticsUseCase: IGetSuperAdminStatisticsUseCase,
    private readonly _getClinicDocumentUseCase: IGetClinicDocumentUseCase,
    private readonly _listPatientsUseCase: IListPatientsUseCase,
    private readonly _updatePatientStatusUseCase: IUpdatePatientStatusUseCase,
    private readonly _getPatientDetailsUseCase: IGetPatientDetailsUseCase,
    private readonly _listDoctorsUseCase: IListDoctorsUseCase,
    private readonly _getDoctorDetailsUseCase: IGetDoctorDetailsUseCase,
  ) {}

  listClinics = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._listClinicsUseCase.execute(
        req.query as unknown as ClinicListQueryDTO,
      );
      ApiResponse.paginated(
        res,
        MESSAGES.response.clinicsRetrieved,
        result.clinics,
        {
          page: result.page,
          limit: result.limit,
          totalItems: result.totalItems,
          totalPages: result.totalPages,
        },
      );
    } catch (error) {
      next(error);
    }
  };

  getClinic = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const clinic = await this._getClinicDetailsUseCase.execute(
        req.params.id as string,
      );
      ApiResponse.success(res, MESSAGES.response.clinicRetrieved, clinic);
    } catch (error) {
      next(error);
    }
  };

  updateClinicStatus = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const clinic = await this._updateClinicStatusUseCase.execute({
        clinicId: req.params.id as string,
        status: req.body?.status,
        reason: req.body?.reason,
        reviewerId: req.user!.sub,
      });
      ApiResponse.success(res, MESSAGES.response.clinicStatusUpdated, clinic);
    } catch (error) {
      next(error);
    }
  };

  getStatistics = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._getStatisticsUseCase.execute();
      ApiResponse.success(
        res,
        MESSAGES.response.superAdminStatisticsRetrieved,
        result,
      );
    } catch (error) {
      next(error);
    }
  };

  listPatients = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._listPatientsUseCase.execute(req.query);
      ApiResponse.paginated(
        res,
        MESSAGES.response.patientsRetrieved,
        result.patients,
        {
          page: result.page,
          limit: result.limit,
          totalItems: result.totalItems,
          totalPages: result.totalPages,
        },
      );
    } catch (error) {
      next(error);
    }
  };

  updatePatientStatus = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const patient = await this._updatePatientStatusUseCase.execute(
        req.params.id as string,
        req.body?.status,
      );
      ApiResponse.success(res, MESSAGES.response.patientStatusUpdated, patient);
    } catch (error) {
      next(error);
    }
  };

  getPatient = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const patient = await this._getPatientDetailsUseCase.execute(
        req.params.id as string,
      );
      ApiResponse.success(res, MESSAGES.response.patientRetrieved, patient);
    } catch (error) {
      next(error);
    }
  };

  listDoctors = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this._listDoctorsUseCase.execute(
        req.query as unknown as DoctorListQueryDTO,
      );
      ApiResponse.paginated(
        res,
        MESSAGES.response.doctorsRetrieved,
        result.doctors,
        {
          page: result.page,
          limit: result.limit,
          totalItems: result.totalItems,
          totalPages: result.totalPages,
        },
      );
    } catch (error) {
      next(error);
    }
  };

  getDoctor = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const doctor = await this._getDoctorDetailsUseCase.execute(
        req.params.id as string,
      );
      ApiResponse.success(res, MESSAGES.response.doctorRetrieved, doctor);
    } catch (error) {
      next(error);
    }
  };

  getClinicDocument = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { id, documentType } = req.params;
      if (typeof id !== "string" || typeof documentType !== "string")
        throw new ValidationError(
          MESSAGES.request.clinicAndDocumentAreRequired,
        );
      const result = await this._getClinicDocumentUseCase.execute(
        id,
        documentType,
      );
      res.status(HttpStatus.OK).type(result.contentType).send(result.content);
    } catch (error) {
      next(error);
    }
  };
}
