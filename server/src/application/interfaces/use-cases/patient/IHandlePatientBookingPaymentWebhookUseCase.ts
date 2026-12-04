import type { BookingWebhookOrderInput } from "@application/interfaces/use-cases/patient/booking-checkout.dto.ts";
export interface IHandlePatientBookingPaymentWebhookUseCase {
  execute(input: BookingWebhookOrderInput): Promise<boolean>;
}
