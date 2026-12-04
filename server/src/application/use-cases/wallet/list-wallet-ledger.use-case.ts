import type { IWalletRepository } from "@application/interfaces/repositories/IWalletRepository.ts";
import type { IListWalletLedgerUseCase } from "@application/interfaces/use-cases/wallet/IListWalletLedgerUseCase.ts";
import type {
  WalletFilters,
  WalletLedgerPageDTO,
} from "@application/dto/billing/financial-contracts.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";
import { validateWalletOwner } from "./wallet-validation.ts";
export class ListWalletLedgerUseCase implements IListWalletLedgerUseCase {
  constructor(private readonly repository: Pick<IWalletRepository, "ledger">) {}
  execute(filters: WalletFilters): Promise<WalletLedgerPageDTO> {
    if (
      !Number.isSafeInteger(filters.page) ||
      filters.page < 1 ||
      !Number.isSafeInteger(filters.limit) ||
      filters.limit < 1 ||
      filters.limit > 100
    )
      throw new BadRequestError(
        "Page must be positive and limit must be between 1 and 100",
      );
    validateWalletOwner(filters.ownerId);
    return this.repository.ledger(filters);
  }
}
