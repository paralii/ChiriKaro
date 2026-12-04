import type { IWalletRepository } from "@application/interfaces/repositories/IWalletRepository.ts";
import type { IDebitWalletBookingUseCase } from "@application/interfaces/use-cases/wallet/IDebitWalletBookingUseCase.ts";
import { validateWalletOperation } from "./wallet-validation.ts";

export class DebitWalletBookingUseCase implements IDebitWalletBookingUseCase {
  constructor(
    private readonly repository: Pick<IWalletRepository, "debitBooking">,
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
      "booking",
    );
    return this.repository.debitBooking(input);
  }
}
