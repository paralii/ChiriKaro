import type {
  VerifyWalletTopupInput,
  WalletTopupDTO,
} from "@application/dto/wallet/wallet-topup.dto.ts";
export interface IVerifyWalletTopupUseCase {
  execute(input: VerifyWalletTopupInput): Promise<WalletTopupDTO>;
}
