export interface IHandleWalletTopupWebhookUseCase {
  execute(rawBody: Buffer, signature: string): Promise<void>;
}
