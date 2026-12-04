import type {
  CreateWalletTopupOrderInput,
  WalletTopupOrderDTO,
} from "@application/dto/wallet/wallet-topup.dto.ts";
export interface ICreateWalletTopupOrderUseCase {
  execute(input: CreateWalletTopupOrderInput): Promise<WalletTopupOrderDTO>;
}
