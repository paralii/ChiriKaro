import { Types } from "mongoose";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import {
  WalletTopupModel,
  type IWalletTopupDocument,
} from "@infrastructure/database/mongodb/models/WalletTopupModel.ts";
import type { WalletTopupOrderDTO } from "@application/dto/wallet/wallet-topup.dto.ts";
import type { ICreateWalletTopupOrderUseCase } from "@application/interfaces/use-cases/wallet-topup/ICreateWalletTopupOrderUseCase.ts";
import { BadRequestError, ConflictError } from "@shared/errors/index.ts";

export class CreateWalletTopupOrderUseCase implements ICreateWalletTopupOrderUseCase {
  constructor(private readonly gateway: IPaymentGateway) {}

  async execute(input: {
    patientId: string;
    amountMinor: number;
    idempotencyKey: string;
  }): Promise<WalletTopupOrderDTO> {
    if (!Types.ObjectId.isValid(input.patientId))
      throw new BadRequestError("Patient ID is invalid");
    if (
      !Number.isSafeInteger(input.amountMinor) ||
      input.amountMinor < 10000 ||
      input.amountMinor > 10000000
    )
      throw new BadRequestError(
        "Wallet top-up must be between ₹100 and ₹100,000",
      );
    if (!/^[A-Za-z0-9._:-]{16,128}$/.test(input.idempotencyKey))
      throw new BadRequestError("Idempotency key is invalid");
    const previous = await WalletTopupModel.findOne({
      patientUserId: new Types.ObjectId(input.patientId),
      idempotencyKey: input.idempotencyKey,
    }).exec();
    if (previous) {
      if (previous.amountMinor !== input.amountMinor)
        throw new ConflictError(
          "This idempotency key was used for another top-up amount",
        );
      if (previous.status !== "PENDING" || !previous.providerOrderId)
        throw new ConflictError(
          "This top-up has already been completed or cannot be retried",
        );
      return this.orderDTO(previous);
    }
    const topup = await WalletTopupModel.create({
      patientUserId: new Types.ObjectId(input.patientId),
      amountMinor: input.amountMinor,
      currency: "INR",
      idempotencyKey: input.idempotencyKey,
      status: "PENDING",
    });
    try {
      const order = await this.gateway.createOrder(
        topup.amountMinor,
        topup.currency,
        `wallet_${topup._id.toString()}`,
      );
      topup.providerOrderId = order.id;
      await topup.save();
      return this.orderDTO(topup);
    } catch (error) {
      await WalletTopupModel.deleteOne({
        _id: topup._id,
        status: "PENDING",
        providerOrderId: null,
      }).exec();
      throw error;
    }
  }

  private orderDTO(topup: IWalletTopupDocument): WalletTopupOrderDTO {
    if (!topup.providerOrderId)
      throw new ConflictError("Wallet order is not ready");
    const mode = topup.providerOrderId.startsWith("test_order_")
      ? "MOCK"
      : "RAZORPAY";
    return {
      topupId: topup._id.toString(),
      amountMinor: topup.amountMinor,
      currency: topup.currency,
      orderId: topup.providerOrderId,
      keyId: mode === "MOCK" ? "" : this.gateway.getPublicKeyId(),
      mode,
    };
  }
}
