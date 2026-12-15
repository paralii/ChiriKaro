import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import { AppointmentModel } from "@infrastructure/database/mongodb/models/AppointmentModel.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { IHandleAppointmentPaymentWebhookUseCase } from "@application/interfaces/use-cases/patient/IHandleAppointmentPaymentWebhookUseCase.ts";
import {
  BadRequestError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { AppointmentPaymentSupportService } from "@application/services/appointment-payment-support.service.ts";

export class HandleAppointmentPaymentWebhookUseCase implements IHandleAppointmentPaymentWebhookUseCase {
  constructor(
    private readonly gateway: IPaymentGateway,
    private readonly support: AppointmentPaymentSupportService,
  ) {}

  async execute(
    rawBody: Buffer,
    signature: string,
    eventId?: string,
  ): Promise<void> {
    if (!this.gateway.verifyWebhookSignature(rawBody, signature))
      throw new BadRequestError("Webhook signature is invalid");
    let event: {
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
    try {
      event = JSON.parse(rawBody.toString("utf8")) as typeof event;
    } catch {
      throw new ValidationError("Webhook payload is invalid");
    }
    const entity = event.payload?.payment?.entity;
    if (!entity?.id || !entity.order_id) return;
    const record = await AppointmentPaymentModel.findOne({
      providerOrderId: entity.order_id,
    }).exec();
    if (!record || record.status === PaymentStatus.SUCCEEDED) return;
    if (
      entity.amount !== record.amountMinor ||
      entity.currency !== record.currency
    )
      throw new BadRequestError(
        "Webhook payment does not match the server order",
      );
    if (event.event === "payment.failed") {
      await AppointmentPaymentModel.updateOne(
        { _id: record._id, status: { $ne: PaymentStatus.SUCCEEDED } },
        {
          $set: {
            status: PaymentStatus.FAILED,
            providerPaymentId: entity.id,
            ...(eventId ? { lastWebhookEventId: eventId } : {}),
          },
        },
      ).exec();
      await this.support.notifyPaymentFailed(
        record.appointmentId.toString(),
        record.patientUserId.toString(),
      );
      return;
    }
    if (event.event !== "payment.captured") return;
    const appointment = await AppointmentModel.findById(
      record.appointmentId,
    ).exec();
    if (!appointment) throw new NotFoundError("Appointment");
    await this.support.recordCaptured(record, appointment, entity.id, eventId);
  }
}
