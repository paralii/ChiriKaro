import type { IWalletRepository } from "@application/interfaces/repositories/IWalletRepository.ts";
import type { IReverseWalletBookingDebitUseCase } from "@application/interfaces/use-cases/wallet/IReverseWalletBookingDebitUseCase.ts";
import { validateWalletOperation } from "./wallet-validation.ts";

export class ReverseWalletBookingDebitUseCase implements IReverseWalletBookingDebitUseCase {
  constructor(
    private readonly repository: Pick<IWalletRepository, "reverseBookingDebit">,
  ) {}

  execute(input: {
    ownerId: string;
    bookingId: string;
    amountMinor: number;
  }): Promise<void> {
    validateWalletOperation(
      input.ownerId,
      input.bookingId,
      input.amountMinor,
      "reversal",
    );
    return this.repository.reverseBookingDebit(input);
  }
}
