import { AppointmentBookingIntentModel } from "@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts";
import { BadRequestError } from "@shared/errors/index.ts";

import type { BookingWebhookOrderInput } from "@application/interfaces/use-cases/patient/booking-checkout.dto.ts";
import type { IHandlePatientBookingPaymentWebhookUseCase } from "@application/interfaces/use-cases/patient/IHandlePatientBookingPaymentWebhookUseCase.ts";
import type { ICapturePatientBookingPaymentUseCase } from "@application/interfaces/use-cases/patient/ICapturePatientBookingPaymentUseCase.ts";

export class HandlePatientBookingPaymentWebhookUseCase implements IHandlePatientBookingPaymentWebhookUseCase {
  constructor(
    private readonly capturePayment: ICapturePatientBookingPaymentUseCase,
  ) {}

  async execute({
    orderId,
    paymentId,
    amount,
    currency,
    event,
    eventId,
  }: BookingWebhookOrderInput) {
    const intent = await AppointmentBookingIntentModel.findOne({
      providerOrderId: orderId,
    }).exec();
    if (!intent) return false;
    if (amount !== intent.amountMinor || currency !== intent.currency)
      throw new BadRequestError("Webhook payment does not match booking order");
    if (event === "payment.failed") {
      await AppointmentBookingIntentModel.updateOne(
        { _id: intent._id, status: "PENDING" },
        { $set: { status: "FAILED", providerPaymentId: paymentId } },
      ).exec();
      return true;
    }
    await this.capturePayment.execute({
      intent,
      paymentId,
      ...(eventId ? { eventId } : {}),
    });
    return true;
  }
}
