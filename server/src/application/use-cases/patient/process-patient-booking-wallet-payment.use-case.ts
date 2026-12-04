import {
  AppointmentBookingIntentModel,
  type IAppointmentBookingIntentDocument,
} from "@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts";
import { WalletLedgerEntryModel } from "@infrastructure/database/mongodb/models/WalletLedgerEntryModel.ts";
import type { IWalletUseCase } from "@application/interfaces/use-cases/wallet/IWalletUseCase.ts";
import { ConflictError, NotFoundError } from "@shared/errors/index.ts";

import type { IProcessPatientBookingWalletPaymentUseCase } from "@application/interfaces/use-cases/patient/IProcessPatientBookingWalletPaymentUseCase.ts";
import type { ICapturePatientBookingPaymentUseCase } from "@application/interfaces/use-cases/patient/ICapturePatientBookingPaymentUseCase.ts";

export class ProcessPatientBookingWalletPaymentUseCase implements IProcessPatientBookingWalletPaymentUseCase {
  constructor(
    private readonly wallet: IWalletUseCase,
    private readonly capturePayment: ICapturePatientBookingPaymentUseCase,
  ) {}

  async execute(source: IAppointmentBookingIntentDocument) {
    if (!this.wallet) throw new ConflictError("Wallet payment is unavailable");
    const previousDebit = await WalletLedgerEntryModel.findOne({
      ownerId: source.patientUserId,
      idempotencyKey: `booking:${source._id.toString()}:wallet-debit`,
    })
      .lean()
      .exec();
    if (!previousDebit) {
      const intentState = await AppointmentBookingIntentModel.findById(
        source._id,
      )
        .select({ status: 1 })
        .lean()
        .exec();
      if (intentState?.status !== "PENDING")
        return intentState
          ? this.statusDTO(
              (await AppointmentBookingIntentModel.findById(
                source._id,
              ).exec()) as IAppointmentBookingIntentDocument,
            )
          : (() => {
              throw new NotFoundError("Booking request");
            })();
    }
    const intent = await AppointmentBookingIntentModel.findOneAndUpdate(
      { _id: source._id, status: "PENDING", paymentMethod: "WALLET" },
      {
        $set: {
          status: "PROCESSING",
          providerOrderId: `wallet_order_${source._id.toString()}`,
          providerPaymentId: `wallet_payment_${source._id.toString()}`,
        },
      },
      { returnDocument: "after" },
    ).exec();
    const active =
      intent ??
      (await AppointmentBookingIntentModel.findById(source._id).exec());
    if (!active) throw new NotFoundError("Booking request");
    if (active.status !== "PROCESSING") return this.statusDTO(active);
    try {
      if (active.appointmentId)
        return this.capturePayment.execute({
          intent: active,
          paymentId: active.providerPaymentId!,
        });
      await this.wallet.debitBooking({
        ownerId: active.patientUserId.toString(),
        bookingId: active._id.toString(),
        amountMinor: active.amountMinor,
      });
      const result = await this.capturePayment.execute({
        intent: active,
        paymentId: active.providerPaymentId!,
      });
      if (result.paymentStatus === "REVIEW")
        await this.wallet.reverseBookingDebit({
          ownerId: active.patientUserId.toString(),
          bookingId: active._id.toString(),
          amountMinor: active.amountMinor,
        });
      return result;
    } catch (error) {
      const latest = await AppointmentBookingIntentModel.findById(
        active._id,
      ).exec();
      if (latest?.status !== "SUCCEEDED" && latest?.status !== "REVIEW") {
        await this.wallet
          .reverseBookingDebit({
            ownerId: active.patientUserId.toString(),
            bookingId: active._id.toString(),
            amountMinor: active.amountMinor,
          })
          .catch(() => undefined);
        await AppointmentBookingIntentModel.updateOne(
          { _id: active._id, status: "PROCESSING" },
          {
            $set: {
              status: "FAILED",
              reviewReason: "Wallet booking failed and the debit was reversed.",
            },
          },
        ).exec();
      }
      throw error;
    }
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
