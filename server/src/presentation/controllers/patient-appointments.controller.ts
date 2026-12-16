import type { NextFunction, Request, Response } from "express";
import type { ICreatePatientAppointmentUseCase } from "@application/interfaces/use-cases/patient/ICreatePatientAppointmentUseCase.ts";
import type { IListPatientAppointmentsUseCase } from "@application/interfaces/use-cases/patient/IListPatientAppointmentsUseCase.ts";
import type { IGetPatientAppointmentUseCase } from "@application/interfaces/use-cases/patient/IGetPatientAppointmentUseCase.ts";
import type { ICancelPatientAppointmentUseCase } from "@application/interfaces/use-cases/patient/ICancelPatientAppointmentUseCase.ts";
import type { IReschedulePatientAppointmentUseCase } from "@application/interfaces/use-cases/patient/IReschedulePatientAppointmentUseCase.ts";
import type { GetPatientAppointmentOutcomeUseCase } from "@application/use-cases/patient/get-patient-appointment-outcome.use-case.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { ValidationError } from "@shared/errors/index.ts";
import { MESSAGES } from "@shared/constants/messages.constants.ts";

export class PatientAppointmentsController {
  constructor(
    private readonly _createAppointment: ICreatePatientAppointmentUseCase,
    private readonly _listAppointments: IListPatientAppointmentsUseCase,
    private readonly _getAppointment: IGetPatientAppointmentUseCase,
    private readonly _cancelAppointment: ICancelPatientAppointmentUseCase,
    private readonly _rescheduleAppointment: IReschedulePatientAppointmentUseCase,
    private readonly _getAppointmentOutcome: GetPatientAppointmentOutcomeUseCase,
  ) {}

  create = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const appointment = await this._createAppointment.execute({
        patientUserId: req.user!.sub,
        listingId: req.body?.listingId,
        date: req.body?.date,
        startsAt: req.body?.startsAt,
        idempotencyKey: req.get("Idempotency-Key"),
      });
      ApiResponse.created(
        res,
        MESSAGES.response.appointmentHeldPendingPayment,
        appointment,
      );
    } catch (error) {
      next(error);
    }
  };

  list = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.success(
        res,
        MESSAGES.response.patientAppointmentsRetrieved,
        await this._listAppointments.execute(req.user!.sub),
      );
    } catch (error) {
      next(error);
    }
  };

  get = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const appointmentId = req.params.appointmentId;
      if (typeof appointmentId !== "string")
        throw new ValidationError(MESSAGES.request.appointmentIdRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.patientAppointmentRetrieved,
        await this._getAppointment.execute(appointmentId, req.user!.sub),
      );
    } catch (error) {
      next(error);
    }
  };

  getOutcome = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const appointmentId = req.params.appointmentId;
      if (typeof appointmentId !== "string")
        throw new ValidationError(MESSAGES.request.appointmentIdRequired);
      ApiResponse.success(
        res,
        "Appointment visit outcome retrieved",
        await this._getAppointmentOutcome.execute(appointmentId, req.user!.sub),
      );
    } catch (error) {
      next(error);
    }
  };

  cancel = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const appointmentId = req.params.appointmentId;
      if (typeof appointmentId !== "string")
        throw new ValidationError(MESSAGES.request.appointmentIdRequired);
      const appointment = await this._cancelAppointment.execute(
        appointmentId,
        req.user!.sub,
        req.body?.reason,
      );
      ApiResponse.success(
        res,
        appointment.cancellationRefundReviewStatus === "PENDING_REVIEW"
          ? MESSAGES.response.paidAppointmentCancellationPendingReview
          : MESSAGES.response.appointmentCancelled,
        appointment,
      );
    } catch (error) {
      next(error);
    }
  };

  reschedule = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const appointmentId = req.params.appointmentId;
      if (typeof appointmentId !== "string")
        throw new ValidationError(MESSAGES.request.appointmentIdRequired);
      const appointment = await this._rescheduleAppointment.execute({
        appointmentId,
        patientUserId: req.user!.sub,
        listingId: req.body?.listingId,
        date: req.body?.date,
        startsAt: req.body?.startsAt,
      });
      ApiResponse.success(
        res,
        MESSAGES.response.appointmentRescheduled,
        appointment,
      );
    } catch (error) {
      next(error);
    }
  };
}
