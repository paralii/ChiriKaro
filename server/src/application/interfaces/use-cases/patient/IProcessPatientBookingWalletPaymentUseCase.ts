import type { IAppointmentBookingIntentDocument } from "@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts";
import type {
  BookingOrderDTO,
  BookingPaymentStatusDTO,
} from "@application/interfaces/use-cases/patient/booking-checkout.dto.ts";
export interface IProcessPatientBookingWalletPaymentUseCase {
  execute(
    intent: IAppointmentBookingIntentDocument,
  ): Promise<BookingOrderDTO | BookingPaymentStatusDTO>;
}
