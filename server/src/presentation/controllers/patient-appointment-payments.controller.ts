import type { NextFunction, Request, Response } from "express";
import type { ICreateAppointmentPaymentOrderUseCase } from "@application/interfaces/use-cases/patient/ICreateAppointmentPaymentOrderUseCase.ts";
import type { IVerifyAppointmentPaymentUseCase } from "@application/interfaces/use-cases/patient/IVerifyAppointmentPaymentUseCase.ts";
import type { IConfirmTestAppointmentPaymentUseCase } from "@application/interfaces/use-cases/patient/IConfirmTestAppointmentPaymentUseCase.ts";
import type { IHandleAppointmentPaymentWebhookUseCase } from "@application/interfaces/use-cases/patient/IHandleAppointmentPaymentWebhookUseCase.ts";
import type { IGetAppointmentPaymentStatusUseCase } from "@application/interfaces/use-cases/patient/IGetAppointmentPaymentStatusUseCase.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { ValidationError } from "@shared/errors/index.ts";
import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { IHandlePatientBookingPaymentWebhookUseCase } from "@application/interfaces/use-cases/patient/IHandlePatientBookingPaymentWebhookUseCase.ts";
import type { IHandleRefundWebhookUseCase } from "@application/interfaces/use-cases/refund/IHandleRefundWebhookUseCase.ts";
import type { IHandleWalletTopupWebhookUseCase } from "@application/interfaces/use-cases/wallet-topup/IHandleWalletTopupWebhookUseCase.ts";

type RawBodyRequest = Request & { rawBody?: Buffer };

export class PatientAppointmentPaymentsController {
  constructor(
    private readonly createPaymentOrder: ICreateAppointmentPaymentOrderUseCase,
    private readonly verifyPayment: IVerifyAppointmentPaymentUseCase,
    private readonly confirmTestPaymentUseCase: IConfirmTestAppointmentPaymentUseCase,
    private readonly handlePaymentWebhook: IHandleAppointmentPaymentWebhookUseCase,
    private readonly getPaymentStatus: IGetAppointmentPaymentStatusUseCase,
    private readonly bookingCheckoutWebhook?: IHandlePatientBookingPaymentWebhookUseCase,
    private readonly handleRefundWebhook?: IHandleRefundWebhookUseCase,
    private readonly handleWalletTopupWebhook?: IHandleWalletTopupWebhookUseCase,
  ) {}

  createOrder = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const appointmentId = req.params.appointmentId;
      if (typeof appointmentId !== "string")
        throw new ValidationError(MESSAGES.request.appointmentIdRequired);
      ApiResponse.created(
        res,
        MESSAGES.response.paymentOrderCreated,
        await this.createPaymentOrder.execute({
          appointmentId,
          patientUserId: req.user!.sub,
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
      const appointmentId = req.params.appointmentId;
      if (typeof appointmentId !== "string")
        throw new ValidationError(MESSAGES.request.appointmentIdRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.paymentStatusVerified,
        await this.verifyPayment.execute({
          appointmentId,
          patientUserId: req.user!.sub,
          orderId: req.body?.razorpay_order_id,
          paymentId: req.body?.razorpay_payment_id,
          signature: req.body?.razorpay_signature,
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  confirmTestPayment = async (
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
        MESSAGES.response.testPaymentCompleted,
        await this.confirmTestPaymentUseCase.execute({
          appointmentId,
          patientUserId: req.user!.sub,
        }),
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
      const appointmentId = req.params.appointmentId;
      if (typeof appointmentId !== "string")
        throw new ValidationError(MESSAGES.request.appointmentIdRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.paymentStatusRetrieved,
        await this.getPaymentStatus.execute(appointmentId, req.user!.sub),
      );
    } catch (error) {
      next(error);
    }
  };

  webhook = async (
    req: RawBodyRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!Buffer.isBuffer(req.rawBody))
        throw new ValidationError(MESSAGES.request.rawWebhookBodyIsUnavailable);
      const signature = req.get("x-razorpay-signature");
      if (!signature)
        throw new ValidationError(MESSAGES.request.webhookSignatureRequired);
      await this.handlePaymentWebhook.execute(
        req.rawBody,
        signature,
        req.get("x-razorpay-event-id") ?? undefined,
      );
      if (this.handleRefundWebhook)
        await this.handleRefundWebhook.execute(req.rawBody, signature);
      if (this.handleWalletTopupWebhook)
        await this.handleWalletTopupWebhook.execute(req.rawBody, signature);
      if (this.bookingCheckoutWebhook) {
        const event = JSON.parse(req.rawBody.toString("utf8")) as {
          event?: string;
          payload?: {
            payment?: {
              entity?: {
                id?: string;
                order_id?: string;
                amount?: number;
                currency?: string;
              };
            };
          };
        };
        const entity = event.payload?.payment?.entity;
        if (
          (event.event === "payment.captured" ||
            event.event === "payment.failed") &&
          entity?.id &&
          entity.order_id &&
          typeof entity.amount === "number" &&
          typeof entity.currency === "string"
        ) {
          await this.bookingCheckoutWebhook.execute({
            orderId: entity.order_id,
            paymentId: entity.id,
            amount: entity.amount,
            currency: entity.currency,
            event: event.event,
            ...(req.get("x-razorpay-event-id")
              ? { eventId: req.get("x-razorpay-event-id")! }
              : {}),
          });
        }
      }
      res.status(200).json({ received: true });
    } catch (error) {
      next(error);
    }
  };
}
