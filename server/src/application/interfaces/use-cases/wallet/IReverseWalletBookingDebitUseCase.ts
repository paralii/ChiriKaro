export interface IReverseWalletBookingDebitUseCase {
  execute(input: {
    ownerId: string;
    bookingId: string;
    amountMinor: number;
  }): Promise<void>;
}
