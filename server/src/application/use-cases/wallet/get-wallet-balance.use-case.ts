import type { IWalletRepository } from "@application/interfaces/repositories/IWalletRepository.ts";
import type { IGetWalletBalanceUseCase } from "@application/interfaces/use-cases/wallet/IGetWalletBalanceUseCase.ts";
import type { WalletBalanceDTO, WalletListDTO, WalletListFilters } from "@application/dto/billing/financial-contracts.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class GetWalletBalanceUseCase implements IGetWalletBalanceUseCase {
  constructor(
    private readonly repository: Pick<IWalletRepository, "balance" | "list">,
  ) {}

  execute(
    ownerId: string,
    ownerType: "PATIENT" | "CLINIC",
  ): Promise<WalletBalanceDTO> {
    if (!/^[a-f\d]{24}$/i.test(ownerId))
      throw new BadRequestError("Wallet owner ID is invalid");
    return this.repository.balance(ownerId, ownerType);
  }

  list(filters: WalletListFilters): Promise<WalletListDTO> {
    if (!Number.isSafeInteger(filters.page) || filters.page < 1 || !Number.isSafeInteger(filters.limit) || filters.limit < 1 || filters.limit > 100)
      throw new BadRequestError("Page must be positive and limit must be between 1 and 100");
    return this.repository.list(filters);
  }
}
