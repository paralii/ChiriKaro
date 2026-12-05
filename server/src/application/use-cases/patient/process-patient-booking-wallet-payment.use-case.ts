import {
  AppointmentBookingIntentModel,
  type IAppointmentBookingIntentDocument,
} from "@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts";
import { WalletLedgerEntryModel } from "@infrastructure/database/mongodb/models/WalletLedgerEntryModel.ts";
import type { IDebitWalletBookingUseCase } from "@application/interfaces/use-cases/wallet/IDebitWalletBookingUseCase.ts";
import type { IReverseWalletBookingDebitUseCase } from "@application/interfaces/use-cases/wallet/IReverseWalletBookingDebitUseCase.ts";
import { NotFoundError } from "@shared/errors/index.ts";

import type { IProcessPatientBookingWalletPaymentUseCase } from "@application/interfaces/use-cases/patient/IProcessPatientBookingWalletPaymentUseCase.ts";
import type { ICapturePatientBookingPaymentUseCase } from "@application/interfaces/use-cases/patient/ICapturePatientBookingPaymentUseCase.ts";

export class ProcessPatientBookingWalletPaymentUseCase implements IProcessPatientBookingWalletPaymentUseCase {
  constructor(
    private readonly debitWallet: IDebitWalletBookingUseCase,
    private readonly reverseWalletDebit: IReverseWalletBookingDebitUseCase,
    private readonly capturePayment: ICapturePatientBookingPaymentUseCase,
  ) {}

  async execute(source: IAppointmentBookingIntentDocument) {
    const previousDebit = await WalletLedgerEntryModel.findOne({
      ownerId: source.patientUserId,
      idempotencyKey: `booking:${source._id.toString()}:wallet-debit`,
    })
      .lean()
      .exec();
    const current = await AppointmentBookingIntentModel.findById(source._id).exec();
    if (!current) throw new NotFoundError("Booking request");
    if (current.status === "PROCESSING" && previousDebit) {
      try {
        const resumed = await this.capturePayment.execute({
          intent: current,
          paymentId: current.providerPaymentId ?? `wallet_payment_${current._id.toString()}`,
        });
        if (resumed.paymentStatus === "REVIEW")
          await this.reverseWalletDebit.execute({
            ownerId: current.patientUserId.toString(),
            bookingId: current._id.toString(),
            amountMinor: current.amountMinor,
          });
        return resumed;
      } catch (error) {
        const latest = await AppointmentBookingIntentModel.findById(current._id).exec();
        if (latest?.status !== "SUCCEEDED" && latest?.status !== "REVIEW") {
          await this.reverseWalletDebit.execute({
            ownerId: current.patientUserId.toString(),
            bookingId: current._id.toString(),
            amountMinor: current.amountMinor,
          }).catch(() => undefined);
          await AppointmentBookingIntentModel.updateOne(
            { _id: current._id, status: "PROCESSING" },
            { $set: { status: "FAILED", reviewReason: "Wallet booking recovery failed and the debit was reversed." } },
          ).exec();
        }
        throw error;
      }
    }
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
      await this.debitWallet.execute({
        ownerId: active.patientUserId.toString(),
        bookingId: active._id.toString(),
        amountMinor: active.amountMinor,
      });
      const result = await this.capturePayment.execute({
        intent: active,
        paymentId: active.providerPaymentId!,
      });
      if (result.paymentStatus === "REVIEW")
        await this.reverseWalletDebit.execute({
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
        await this.reverseWalletDebit
          .execute({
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
