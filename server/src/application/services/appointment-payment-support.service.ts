import { Types } from "mongoose";
import { AppointmentStatus } from "@domain/enum/appointment-status.enum.ts";
import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import { AppointmentModel } from "@infrastructure/database/mongodb/models/AppointmentModel.ts";
import { AppointmentDayAllocationModel } from "@infrastructure/database/mongodb/models/AppointmentDayAllocationModel.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type {
  PaymentOrderDTO,
  PaymentStatusDTO,
} from "@application/interfaces/use-cases/patient/appointment-payment.dto.ts";
import { BadRequestError, NotFoundError } from "@shared/errors/index.ts";

export class AppointmentPaymentSupportService {
  constructor(private readonly gateway: IPaymentGateway) {}

  async loadOwnedAppointment(appointmentId: string, patientUserId: string) {
    if (
      !Types.ObjectId.isValid(appointmentId) ||
      !Types.ObjectId.isValid(patientUserId)
    )
      throw new BadRequestError("Appointment or patient identity is invalid");
    const patientObjectId = new Types.ObjectId(patientUserId);
    const appointment = await AppointmentModel.findOne({
      _id: new Types.ObjectId(appointmentId),
      patientUserId: patientObjectId,
    }).exec();
    if (!appointment) throw new NotFoundError("Appointment");
    return { appointment, patientObjectId };
  }

  async recordCaptured(
    payment: InstanceType<typeof AppointmentPaymentModel>,
    appointment: InstanceType<typeof AppointmentModel>,
    providerPaymentId: string,
    eventId?: string,
  ): Promise<void> {
    const now = new Date();
    const confirmed = await AppointmentModel.findOneAndUpdate(
      {
        _id: appointment._id,
        status: AppointmentStatus.PENDING_PAYMENT,
        holdExpiresAt: { $gt: now },
      },
      { $set: { status: AppointmentStatus.CONFIRMED } },
      { returnDocument: "after" },
    ).exec();
    await AppointmentPaymentModel.updateOne(
      { _id: payment._id, status: { $ne: PaymentStatus.SUCCEEDED } },
      {
        $set: {
          status: PaymentStatus.SUCCEEDED,
          providerPaymentId,
          ...(eventId ? { lastWebhookEventId: eventId } : {}),
        },
      },
    ).exec();
    const latestAppointment = await AppointmentModel.findById(appointment._id)
      .select({ status: 1, holdExpiresAt: 1 })
      .exec();
    if (latestAppointment?.status === AppointmentStatus.CANCELLED) {
      await AppointmentPaymentModel.updateOne(
        { _id: payment._id, status: PaymentStatus.SUCCEEDED },
        { $set: { refundReviewStatus: "PENDING_REVIEW" } },
      ).exec();
    }
    if (!confirmed) return;
    const allocationId = `${appointment.clinicId.toString()}:${appointment.doctorUserId.toString()}:${appointment.localDate}`;
    await AppointmentDayAllocationModel.updateOne(
      {
        _id: allocationId,
        "reservations.appointmentId": appointment._id,
        "reservations.status": "PENDING_PAYMENT",
      },
      { $set: { "reservations.$.status": "CONFIRMED" } },
    ).exec();
  }

  orderDTO(
    appointmentId: string,
    orderId: string,
    amountMinor: number,
    currency: string,
    status: string,
  ): PaymentOrderDTO {
    const mode = orderId.startsWith("test_order_") ? "MOCK" : "RAZORPAY";
    return {
      appointmentId,
      orderId,
      amountMinor,
      currency,
      keyId: mode === "MOCK" ? "" : this.gateway.getPublicKeyId(),
      mode,
      status,
    };
  }

  statusDTO(
    appointmentId: string,
    paymentStatus: string,
    appointmentStatus: string,
    refundReviewStatus?: "NOT_REQUIRED" | "PENDING_REVIEW",
  ): PaymentStatusDTO {
    return {
      appointmentId,
      paymentStatus,
      appointmentStatus,
      ...(refundReviewStatus ? { refundReviewStatus } : {}),
    };
  }
}
