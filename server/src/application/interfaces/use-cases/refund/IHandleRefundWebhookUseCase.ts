export interface IHandleRefundWebhookUseCase {
  execute(rawBody: Buffer, signature: string): Promise<void>;
}
