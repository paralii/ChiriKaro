import { AppointmentBookingIntentModel } from "@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts";
import { BadRequestError } from "@shared/errors/index.ts";

import type { BookingWebhookOrderInput } from "@application/interfaces/use-cases/patient/booking-checkout.dto.ts";
import type { IHandlePatientBookingPaymentWebhookUseCase } from "@application/interfaces/use-cases/patient/IHandlePatientBookingPaymentWebhookUseCase.ts";
import type { ICapturePatientBookingPaymentUseCase } from "@application/interfaces/use-cases/patient/ICapturePatientBookingPaymentUseCase.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";

export class HandlePatientBookingPaymentWebhookUseCase implements IHandlePatientBookingPaymentWebhookUseCase {
  constructor(
    private readonly capturePayment: ICapturePatientBookingPaymentUseCase,
    private readonly notifications?: ICreateNotificationUseCase,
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
      try {
        await this.notifications?.execute({
          userId: intent.patientUserId.toString(),
          type: NotificationType.APPOINTMENT_PAYMENT_FAILED,
          title: "Appointment payment failed",
          message: "Your appointment payment was not completed. Review your booking status before trying again.",
          targetPath: "/patient/appointments",
          eventKey: `booking:${intent._id.toString()}:payment:failed`,
        });
      } catch {
        // Payment status remains authoritative if notification delivery fails.
      }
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
