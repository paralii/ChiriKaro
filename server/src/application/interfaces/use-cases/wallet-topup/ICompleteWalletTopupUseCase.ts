import type { WalletTopupDTO } from "@application/dto/wallet/wallet-topup.dto.ts";
import type { IWalletTopupDocument } from "@infrastructure/database/mongodb/models/WalletTopupModel.ts";
export interface ICompleteWalletTopupUseCase {
  execute(input: {
    topup: IWalletTopupDocument;
    providerPaymentId: string;
    eventId?: string;
  }): Promise<WalletTopupDTO>;
}
