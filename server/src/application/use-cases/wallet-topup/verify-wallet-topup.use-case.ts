import { Types } from "mongoose";
import { WalletTopupModel } from "@infrastructure/database/mongodb/models/WalletTopupModel.ts";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@shared/errors/index.ts";
import {
  toWalletTopupDTO,
  type WalletTopupDTO,
} from "@application/dto/wallet/wallet-topup.dto.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { ICompleteWalletTopupUseCase } from "@application/interfaces/use-cases/wallet-topup/ICompleteWalletTopupUseCase.ts";
import type { IVerifyWalletTopupUseCase } from "@application/interfaces/use-cases/wallet-topup/IVerifyWalletTopupUseCase.ts";

export class VerifyWalletTopupUseCase implements IVerifyWalletTopupUseCase {
  constructor(
    private readonly gateway: IPaymentGateway,
    private readonly completeTopup: ICompleteWalletTopupUseCase,
  ) {}

  async execute(input: {
    topupId: string;
    patientId: string;
    orderId: unknown;
    paymentId: unknown;
    signature: unknown;
  }): Promise<WalletTopupDTO> {
    const topup = await this.owned(input.topupId, input.patientId);
    if (topup.status === "SUCCEEDED") return toWalletTopupDTO(topup);
    const payload = this.gateway.assertCheckoutPayload(
      input.orderId,
      input.paymentId,
      input.signature,
    );
    if (
      payload.orderId !== topup.providerOrderId ||
      !this.gateway.verifyCheckoutSignature(
        payload.orderId,
        payload.paymentId,
        payload.signature,
      )
    )
      throw new BadRequestError("Top-up payment signature is invalid");
    const payment = await this.gateway.fetchPayment(payload.paymentId);
    if (
      payment.order_id !== topup.providerOrderId ||
      payment.amount !== topup.amountMinor ||
      payment.currency !== topup.currency
    )
      throw new BadRequestError(
        "Top-up payment does not match the wallet order",
      );
    if (payment.status !== "captured" || !payment.captured)
      throw new ConflictError("Top-up payment has not been captured");
    return this.completeTopup.execute({ topup, providerPaymentId: payment.id });
  }

  private async owned(id: string, patientId: string) {
    if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(patientId))
      throw new BadRequestError("Top-up or patient ID is invalid");
    const topup = await WalletTopupModel.findOne({
      _id: new Types.ObjectId(id),
      patientUserId: new Types.ObjectId(patientId),
    }).exec();
    if (!topup) throw new NotFoundError("Wallet top-up");
    return topup;
  }
}
