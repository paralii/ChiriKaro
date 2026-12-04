import type { IWalletRepository } from "@application/interfaces/repositories/IWalletRepository.ts";
import type { ICreditWalletTopupUseCase } from "@application/interfaces/use-cases/wallet/ICreditWalletTopupUseCase.ts";
import { validateWalletOperation } from "./wallet-validation.ts";
export class CreditWalletTopupUseCase implements ICreditWalletTopupUseCase {
  constructor(
    private readonly repository: Pick<IWalletRepository, "creditTopup">,
  ) {}
  execute(input: {
    ownerId: string;
    topupId: string;
    amountMinor: number;
  }): Promise<void> {
    validateWalletOperation(
      input.ownerId,
      input.topupId,
      input.amountMinor,
      "top-up",
    );
    return this.repository.creditTopup(input);
  }
}
