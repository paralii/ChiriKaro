import type {
  BookingCaptureInput,
  BookingPaymentStatusDTO,
} from "@application/interfaces/use-cases/patient/booking-checkout.dto.ts";
export interface ICapturePatientBookingPaymentUseCase {
  execute(input: BookingCaptureInput): Promise<BookingPaymentStatusDTO>;
}
