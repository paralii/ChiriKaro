import { Types } from "mongoose";
import {
  AppointmentBookingIntentModel,
  type IAppointmentBookingIntentDocument,
} from "@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import { BadRequestError, NotFoundError } from "@shared/errors/index.ts";

import type { IVerifyPatientBookingPaymentUseCase } from "@application/interfaces/use-cases/patient/IVerifyPatientBookingPaymentUseCase.ts";
import type { ICapturePatientBookingPaymentUseCase } from "@application/interfaces/use-cases/patient/ICapturePatientBookingPaymentUseCase.ts";

export class VerifyPatientBookingPaymentUseCase implements IVerifyPatientBookingPaymentUseCase {
  constructor(
    private readonly razorpay: IPaymentGateway,
    private readonly capturePayment: ICapturePatientBookingPaymentUseCase,
  ) {}

  async execute(
    intentId: string,
    patientUserId: string,
    orderId: unknown,
    paymentId: unknown,
    signature: unknown,
  ) {
    const intent = await this.ownedIntent(intentId, patientUserId);
    if (intent.status === "SUCCEEDED" || intent.status === "REVIEW")
      return this.statusDTO(intent);
    const payload = this.razorpay.assertCheckoutPayload(
      orderId,
      paymentId,
      signature,
    );
    if (
      intent.providerOrderId !== payload.orderId ||
      !this.razorpay.verifyCheckoutSignature(
        payload.orderId,
        payload.paymentId,
        payload.signature,
      )
    )
      throw new BadRequestError("Payment verification details are invalid");
    const payment = await this.razorpay.fetchPayment(payload.paymentId);
    if (
      payment.order_id !== payload.orderId ||
      payment.amount !== intent.amountMinor ||
      payment.currency !== intent.currency
    )
      throw new BadRequestError("Payment does not match this booking");
    if (payment.status !== "captured" || !payment.captured)
      return this.statusDTO(intent);
    return this.capturePayment.execute({
      intent: intent,
      paymentId: payload.paymentId,
    });
  }

  private async ownedIntent(id: string, patientUserId: string) {
    if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(patientUserId))
      throw new BadRequestError("Booking request identity is invalid");
    const intent = await AppointmentBookingIntentModel.findOne({
      _id: new Types.ObjectId(id),
      patientUserId: new Types.ObjectId(patientUserId),
    }).exec();
    if (!intent) throw new NotFoundError("Booking request");
    return intent;
  }

  private statusDTO(intent: IAppointmentBookingIntentDocument) {
    return {
      bookingIntentId: intent._id.toString(),
      paymentStatus: intent.status,
      appointmentStatus:
        intent.status === "SUCCEEDED" ? "CONFIRMED" : "NOT_CONFIRMED",
      appointmentId: intent.appointmentId?.toString() ?? null,
      reviewRequired: intent.status === "REVIEW",
      reviewReason: intent.reviewReason,
    };
  }
}
