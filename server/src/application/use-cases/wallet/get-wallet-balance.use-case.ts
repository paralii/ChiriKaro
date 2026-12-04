import type { IWalletRepository } from "@application/interfaces/repositories/IWalletRepository.ts";
import type { IGetWalletBalanceUseCase } from "@application/interfaces/use-cases/wallet/IGetWalletBalanceUseCase.ts";
import type { WalletBalanceDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class GetWalletBalanceUseCase implements IGetWalletBalanceUseCase {
  constructor(
    private readonly repository: Pick<IWalletRepository, "balance">,
  ) {}

  execute(
    ownerId: string,
    ownerType: "PATIENT" | "CLINIC",
  ): Promise<WalletBalanceDTO> {
    if (!/^[a-f\d]{24}$/i.test(ownerId))
      throw new BadRequestError("Wallet owner ID is invalid");
    return this.repository.balance(ownerId, ownerType);
  }
}
