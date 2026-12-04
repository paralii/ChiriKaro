import type {
  ConfirmTestWalletTopupInput,
  WalletTopupDTO,
} from "@application/dto/wallet/wallet-topup.dto.ts";
export interface IConfirmTestWalletTopupUseCase {
  execute(input: ConfirmTestWalletTopupInput): Promise<WalletTopupDTO>;
}
