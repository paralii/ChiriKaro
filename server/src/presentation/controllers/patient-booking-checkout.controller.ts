import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import type { PatientBookingCheckoutUseCase } from "@application/use-cases/patient/patient-booking-checkout.use-case.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { ValidationError } from "@shared/errors/index.ts";

export class PatientBookingCheckoutController {
  constructor(private readonly checkout: PatientBookingCheckoutUseCase) {}
  createOrder = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      ApiResponse.created(
        res,
        MESSAGES.response.paymentOrderCreated,
        await this.checkout.createOrder({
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
        await this.checkout.verify(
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
        await this.checkout.confirmTest(id, req.user!.sub),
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
        await this.checkout.status(id, req.user!.sub),
      );
    } catch (error) {
      next(error);
    }
  };
}
