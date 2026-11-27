import { Types } from "mongoose";
import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import type { IAppointmentPaymentRepository } from "@application/interfaces/repositories/IAppointmentPaymentRepository.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
export class AppointmentPaymentRepository implements IAppointmentPaymentRepository {
  async hasSuccessfulPayment(appointmentId: string, patientUserId: string) {
    return Boolean(
      await AppointmentPaymentModel.exists({
        appointmentId: new Types.ObjectId(appointmentId),
        patientUserId: new Types.ObjectId(patientUserId),
        status: PaymentStatus.SUCCEEDED,
      }).exec(),
    );
  }
  async getRefundReviewStatus(appointmentId: string) {
    const row = await AppointmentPaymentModel.findOne({
      appointmentId: new Types.ObjectId(appointmentId),
    })
      .select({ refundReviewStatus: 1 })
      .lean()
      .exec();
    return row?.refundReviewStatus ?? null;
  }
  async markRefundReviewPending(appointmentId: string) {
    await AppointmentPaymentModel.updateOne(
      {
        appointmentId: new Types.ObjectId(appointmentId),
        status: PaymentStatus.SUCCEEDED,
      },
      { $set: { refundReviewStatus: "PENDING_REVIEW" } },
    ).exec();
  }
}
