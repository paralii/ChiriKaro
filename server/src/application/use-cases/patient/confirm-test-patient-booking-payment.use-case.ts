import { Types } from "mongoose";
import {
  AppointmentBookingIntentModel,
  type IAppointmentBookingIntentDocument,
} from "@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@shared/errors/index.ts"; 

import type { IConfirmTestPatientBookingPaymentUseCase } from "@application/interfaces/use-cases/patient/IConfirmTestPatientBookingPaymentUseCase.ts";
import type { ICapturePatientBookingPaymentUseCase } from "@application/interfaces/use-cases/patient/ICapturePatientBookingPaymentUseCase.ts";

export class ConfirmTestPatientBookingPaymentUseCase implements IConfirmTestPatientBookingPaymentUseCase {
  constructor(
    private readonly razorpay: IPaymentGateway,
    private readonly capturePayment: ICapturePatientBookingPaymentUseCase,
  ) {}

  async execute(intentId: string, patientUserId: string) {
    if (this.razorpay.getMode() !== "MOCK")
      throw new BadRequestError("Test payments are not enabled");
    const intent = await this.ownedIntent(intentId, patientUserId);
    if (!intent.providerOrderId?.startsWith("test_order_"))
      throw new ConflictError("A test payment order was not created");
    return this.capturePayment.execute({
      intent,
      paymentId: `test_payment_${intent._id.toString()}`,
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
