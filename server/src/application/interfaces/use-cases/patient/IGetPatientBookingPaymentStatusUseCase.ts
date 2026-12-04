import type { BookingPaymentStatusDTO } from "@application/interfaces/use-cases/patient/booking-checkout.dto.ts";
export interface IGetPatientBookingPaymentStatusUseCase {
  execute(
    intentId: string,
    patientUserId: string,
  ): Promise<BookingPaymentStatusDTO>;
}
