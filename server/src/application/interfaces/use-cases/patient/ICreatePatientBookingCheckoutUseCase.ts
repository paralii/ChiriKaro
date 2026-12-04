import type {
  BookingCheckoutInput,
  BookingOrderDTO,
  BookingPaymentStatusDTO,
} from "@application/interfaces/use-cases/patient/booking-checkout.dto.ts";
export interface ICreatePatientBookingCheckoutUseCase {
  execute(
    input: BookingCheckoutInput,
  ): Promise<BookingOrderDTO | BookingPaymentStatusDTO>;
}
