export interface ICreditWalletRefundUseCase {
  execute(input: {
    ownerId: string;
    refundId: string;
    amountMinor: number;
  }): Promise<void>;
}
