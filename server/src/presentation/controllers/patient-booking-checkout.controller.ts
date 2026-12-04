import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import type { ICreatePatientBookingCheckoutUseCase } from "@application/interfaces/use-cases/patient/ICreatePatientBookingCheckoutUseCase.ts";
import type { IVerifyPatientBookingPaymentUseCase } from "@application/interfaces/use-cases/patient/IVerifyPatientBookingPaymentUseCase.ts";
import type { IConfirmTestPatientBookingPaymentUseCase } from "@application/interfaces/use-cases/patient/IConfirmTestPatientBookingPaymentUseCase.ts";
import type { IGetPatientBookingPaymentStatusUseCase } from "@application/interfaces/use-cases/patient/IGetPatientBookingPaymentStatusUseCase.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { ValidationError } from "@shared/errors/index.ts";

export class PatientBookingCheckoutController {
  constructor(
    private readonly createCheckout: ICreatePatientBookingCheckoutUseCase,
    private readonly verifyPayment: IVerifyPatientBookingPaymentUseCase,
    private readonly confirmTestPayment: IConfirmTestPatientBookingPaymentUseCase,
    private readonly getPaymentStatus: IGetPatientBookingPaymentStatusUseCase,
  ) {}
  createOrder = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.created(
        res,
        MESSAGES.response.paymentOrderCreated,
        await this.createCheckout.execute({
          ...req.body,
          patientUserId: req.user!.sub,
          idempotencyKey: req.get("Idempotency-Key"),
        }),
      );
    } catch (error) {
      next(error);
    }
  };
  verify = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = req.params.bookingIntentId;
      if (typeof id !== "string")
        throw new ValidationError(MESSAGES.request.bookingRequestIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.paymentVerificationCompleted,
        await this.verifyPayment.execute(
          id,
          req.user!.sub,
          req.body?.razorpay_order_id,
          req.body?.razorpay_payment_id,
          req.body?.razorpay_signature,
        ),
      );
    } catch (error) {
      next(error);
    }
  };
  testConfirm = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = req.params.bookingIntentId;
      if (typeof id !== "string")
        throw new ValidationError(MESSAGES.request.bookingRequestIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.testPaymentCompleted,
        await this.confirmTestPayment.execute(id, req.user!.sub),
      );
    } catch (error) {
      next(error);
    }
  };
  status = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = req.params.bookingIntentId;
      if (typeof id !== "string")
        throw new ValidationError(MESSAGES.request.bookingRequestIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.bookingStatusRetrieved,
        await this.getPaymentStatus.execute(id, req.user!.sub),
      );
    } catch (error) {
      next(error);
    }
  };
}
