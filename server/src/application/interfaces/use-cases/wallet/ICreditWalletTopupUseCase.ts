export interface ICreditWalletTopupUseCase {
  execute(input: {
    ownerId: string;
    topupId: string;
    amountMinor: number;
  }): Promise<void>;
}
