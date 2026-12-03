export interface WalletTopupOrderDTO { topupId: string; amountMinor: number; currency: "INR"; orderId: string; keyId: string; mode: "MOCK" | "RAZORPAY"; }
export interface WalletTopupDTO { topupId: string; amountMinor: number; currency: "INR"; status: "PENDING" | "SUCCEEDED" | "FAILED"; createdAt: string; }
export interface IWalletTopupUseCase {
  createOrder(input: { patientId: string; amountMinor: number; idempotencyKey: string }): Promise<WalletTopupOrderDTO>;
  verify(input: { topupId: string; patientId: string; orderId: unknown; paymentId: unknown; signature: unknown }): Promise<WalletTopupDTO>;
  confirmTest(input: { topupId: string; patientId: string }): Promise<WalletTopupDTO>;
  handleWebhook(rawBody: Buffer, signature: string): Promise<void>;
}
