import {
  WalletTopupModel,
  type IWalletTopupDocument,
} from "@infrastructure/database/mongodb/models/WalletTopupModel.ts";
import { ConflictError } from "@shared/errors/index.ts";
import {
  toWalletTopupDTO,
  type WalletTopupDTO,
} from "@application/dto/wallet/wallet-topup.dto.ts";
import type { ICreditWalletTopupUseCase } from "@application/interfaces/use-cases/wallet/ICreditWalletTopupUseCase.ts";
import type { ICompleteWalletTopupUseCase } from "@application/interfaces/use-cases/wallet-topup/ICompleteWalletTopupUseCase.ts";

export class CompleteWalletTopupUseCase implements ICompleteWalletTopupUseCase {
  constructor(private readonly creditTopup: ICreditWalletTopupUseCase) {}

  async execute({
    topup,
    providerPaymentId,
    eventId,
  }: {
    topup: IWalletTopupDocument;
    providerPaymentId: string;
    eventId?: string;
  }): Promise<WalletTopupDTO> {
    await this.creditTopup.execute({
      ownerId: topup.patientUserId.toString(),
      topupId: topup._id.toString(),
      amountMinor: topup.amountMinor,
    });
    const saved = await WalletTopupModel.findOneAndUpdate(
      { _id: topup._id, status: "PENDING" },
      {
        $set: {
          status: "SUCCEEDED",
          providerPaymentId,
          ...(eventId ? { lastWebhookEventId: eventId } : {}),
        },
      },
      { returnDocument: "after" },
    ).exec();
    if (saved) return toWalletTopupDTO(saved);
    const current = await WalletTopupModel.findById(topup._id).exec();
    if (!current || current.status !== "SUCCEEDED")
      throw new ConflictError(
        "Wallet top-up was credited but its status needs reconciliation",
      );
    return toWalletTopupDTO(current);
  }
}
