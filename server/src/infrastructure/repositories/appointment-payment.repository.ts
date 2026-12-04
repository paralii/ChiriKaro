import { Types } from "mongoose";
import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import type { IAppointmentPaymentRepository } from "@application/interfaces/repositories/IAppointmentPaymentRepository.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
export class AppointmentPaymentRepository implements IAppointmentPaymentRepository {
  async successfulPaymentAmount(appointmentId: string, patientUserId: string) {
    const payment = await AppointmentPaymentModel.findOne({
      appointmentId: new Types.ObjectId(appointmentId),
      patientUserId: new Types.ObjectId(patientUserId),
      status: PaymentStatus.SUCCEEDED,
    })
      .select({
        amountMinor: 1,
        refundReservedAmountMinor: 1,
        activeSettlementId: 1,
        completedSettlementId: 1,
        paymentMethod: 1,
      })
      .lean()
      .exec();
    return payment
      ? {
          amountMinor: payment.amountMinor,
          eligibleForWalletCredit:
            payment.paymentMethod === "WALLET" ||
            (payment.refundReservedAmountMinor === 0 &&
              payment.activeSettlementId === null &&
              payment.completedSettlementId === null),
        }
      : null;
  }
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
}
