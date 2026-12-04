import type { ICreditWalletRefundUseCase } from "@application/interfaces/use-cases/wallet/ICreditWalletRefundUseCase.ts";
import type { IWalletRepository } from "@application/interfaces/repositories/IWalletRepository.ts";
import { validateWalletOperation } from "./wallet-validation.ts";
export class CreditWalletRefundUseCase implements ICreditWalletRefundUseCase {
  constructor(
    private readonly repository: Pick<IWalletRepository, "creditRefund">,
  ) {}
  execute(input: {
    ownerId: string;
    refundId: string;
    amountMinor: number;
  }): Promise<void> {
    validateWalletOperation(
      input.ownerId,
      input.refundId,
      input.amountMinor,
      "refund",
    );
    return this.repository.creditRefund(input);
  }
}
