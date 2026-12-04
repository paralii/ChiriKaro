import type { IWalletRepository } from "@application/interfaces/repositories/IWalletRepository.ts";
import type { IGetWalletBalanceUseCase } from "@application/interfaces/use-cases/wallet/IGetWalletBalanceUseCase.ts";
import type { WalletBalanceDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import { validateWalletOwner } from "./wallet-validation.ts";
export class GetWalletBalanceUseCase implements IGetWalletBalanceUseCase {
  constructor(private readonly repository: Pick<IWalletRepository, "balance">) {}
  execute(ownerId: string, ownerType: "PATIENT" | "CLINIC"): Promise<WalletBalanceDTO> { validateWalletOwner(ownerId); return this.repository.balance(ownerId, ownerType); }
}
