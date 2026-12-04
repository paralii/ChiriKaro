import type { WalletBalanceDTO } from "@application/dto/billing/financial-contracts.dto.ts";
export interface IGetWalletBalanceUseCase {
  execute(
    ownerId: string,
    ownerType: "PATIENT" | "CLINIC",
  ): Promise<WalletBalanceDTO>;
}
