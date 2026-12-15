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
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import type { IClinicRepository } from "@application/interfaces/repositories/IClinicRepository.ts";
import type { IUserRepository } from "@application/interfaces/repositories/IUserRepository.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import { Role } from "@domain/value-objects/Role.ts";
import { UserStatus } from "@domain/enum/user-statues.enum.ts";

export class AppointmentPaymentSupportService {
  constructor(
    private readonly gateway: IPaymentGateway,
    private readonly notifications?: ICreateNotificationUseCase,
    private readonly clinics?: IClinicRepository,
    private readonly users?: IUserRepository,
  ) {}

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
    if (!confirmed) {
      if (latestAppointment?.status === AppointmentStatus.CONFIRMED)
        await this.notifyAppointmentConfirmed(appointment);
      return;
    }
    const allocationId = `${appointment.clinicId.toString()}:${appointment.doctorUserId.toString()}:${appointment.localDate}`;
    await AppointmentDayAllocationModel.updateOne(
      {
        _id: allocationId,
        "reservations.appointmentId": appointment._id,
        "reservations.status": "PENDING_PAYMENT",
      },
      { $set: { "reservations.$.status": "CONFIRMED" } },
    ).exec();
    await this.notifyAppointmentConfirmed(confirmed);
  }

  async notifyPaymentFailed(appointmentId: string, patientUserId: string) {
    if (!this.notifications) return;
    try {
      await this.notifications.execute({
        userId: patientUserId,
        type: NotificationType.APPOINTMENT_PAYMENT_FAILED,
        title: "Appointment payment failed",
        message: "Your appointment payment was not completed. You can review the appointment and try again if the payment hold is still active.",
        targetPath: `/patient/appointments/${appointmentId}`,
        eventKey: `appointment:${appointmentId}:payment:failed`,
      });
    } catch {
      // Payment status remains authoritative if notification delivery fails.
    }
  }

  private async notifyAppointmentConfirmed(
    appointment: InstanceType<typeof AppointmentModel>,
  ): Promise<void> {
    if (!this.notifications) return;
    const recipients = new Map<string, { path: string; title: string }>([
      [appointment.patientUserId.toString(), {
        path: `/patient/appointments/${appointment._id.toString()}`,
        title: "Appointment confirmed",
      }],
      [appointment.doctorUserId.toString(), {
        path: "/doctor/queue",
        title: "New appointment booked",
      }],
    ]);
    const [clinic, members] = await Promise.all([
      this.clinics?.findById(appointment.clinicId.toString()).catch(() => null) ?? null,
      this.users?.findByClinic(appointment.clinicId.toString()).catch(() => []) ?? [],
    ]);
    if (clinic?.ownerAdminId)
      recipients.set(clinic.ownerAdminId, { path: "/clinic/queue", title: "New appointment booked" });
    for (const member of members) {
      if (member.role === Role.STAFF && member.status === UserStatus.ACTIVE)
        recipients.set(member.id, { path: "/staff/queue", title: "New appointment booked" });
    }
    await Promise.all(
      [...recipients].map(async ([userId, recipient]) => {
        try {
          await this.notifications!.execute({
            userId,
            type: NotificationType.APPOINTMENT_CONFIRMED,
            title: recipient.title,
            message: `Your appointment at ${appointment.clinicNameSnapshot} with ${appointment.doctorNameSnapshot} is confirmed for ${appointment.localDate} at ${appointment.localStartTime}.`,
            targetPath: recipient.path,
            eventKey: `appointment:${appointment._id.toString()}:confirmed:${userId}`,
          });
        } catch {
          // Confirmed payment and appointment state remain authoritative.
        }
      }),
    );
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
