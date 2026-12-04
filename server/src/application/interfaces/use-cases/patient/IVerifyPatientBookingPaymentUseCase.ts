import type { BookingPaymentStatusDTO } from "@application/interfaces/use-cases/patient/booking-checkout.dto.ts";
export interface IVerifyPatientBookingPaymentUseCase {
  execute(
    intentId: string,
    patientUserId: string,
    orderId: unknown,
    paymentId: unknown,
    signature: unknown,
  ): Promise<BookingPaymentStatusDTO>;
}
