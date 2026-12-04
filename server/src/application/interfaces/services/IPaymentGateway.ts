export type CheckoutPayload = {
  orderId: string;
  paymentId: string;
  signature: string;
};
export type ProviderPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  captured: boolean;
};
export type ProviderRefund = {
  id: string;
  payment_id: string;
  amount: number;
  currency: string;
  status: string;
};
export interface IPaymentGateway {
  getMode(): "MOCK" | "RAZORPAY";
  getPublicKeyId(): string;
  createOrder(
    amount: number,
    currency: string,
    receipt: string,
  ): Promise<{ id: string; amount: number; currency: string; status: string }>;
  assertCheckoutPayload(
    orderId: unknown,
    paymentId: unknown,
    signature: unknown,
  ): CheckoutPayload;
  verifyCheckoutSignature(
    orderId: string,
    paymentId: string,
    signature: string,
  ): boolean;
  verifyWebhookSignature(rawBody: Buffer, signature: string): boolean;
  fetchPayment(paymentId: string): Promise<ProviderPayment>;
  createRefund(
    paymentId: string,
    amountMinor: number,
    receipt: string,
  ): Promise<ProviderRefund>;
}
