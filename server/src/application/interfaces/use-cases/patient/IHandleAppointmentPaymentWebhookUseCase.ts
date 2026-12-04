export interface IHandleAppointmentPaymentWebhookUseCase {
  execute(rawBody: Buffer, signature: string, eventId?: string): Promise<void>;
}
