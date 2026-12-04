export interface IDebitWalletBookingUseCase {
  execute(input: {
    ownerId: string;
    bookingId: string;
    amountMinor: number;
  }): Promise<void>;
}
