import { Types } from "mongoose";
import { WalletTopupModel } from "@infrastructure/database/mongodb/models/WalletTopupModel.ts";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@shared/errors/index.ts";
import { type WalletTopupDTO } from "@application/dto/wallet/wallet-topup.dto.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { ICompleteWalletTopupUseCase } from "@application/interfaces/use-cases/wallet-topup/ICompleteWalletTopupUseCase.ts";
import type { IConfirmTestWalletTopupUseCase } from "@application/interfaces/use-cases/wallet-topup/IConfirmTestWalletTopupUseCase.ts";

export class ConfirmTestWalletTopupUseCase implements IConfirmTestWalletTopupUseCase {
  constructor(
    private readonly gateway: IPaymentGateway,
    private readonly completeTopup: ICompleteWalletTopupUseCase,
  ) {}

  async execute(input: {
    topupId: string;
    patientId: string;
  }): Promise<WalletTopupDTO> {
    if (this.gateway.getMode() !== "MOCK")
      throw new BadRequestError("Test top-ups are disabled");
    const topup = await this.owned(input.topupId, input.patientId);
    if (!topup.providerOrderId?.startsWith("test_order_"))
      throw new ConflictError("A test wallet order was not created");
    return this.completeTopup.execute({
      topup,
      providerPaymentId: `test_wallet_payment_${topup._id.toString()}`,
    });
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
