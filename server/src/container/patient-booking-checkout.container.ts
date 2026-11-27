import { PatientBookingCheckoutController } from "@presentation/controllers/patient-booking-checkout.controller.ts";
import { PatientBookingCheckoutRouter } from "@presentation/routes/patient-booking-checkout.routes.ts";
import { patientBookingDependencies as dependencies } from "@container/patient-booking.dependencies.ts";

export const patientBookingCheckoutRouter = PatientBookingCheckoutRouter(
  new PatientBookingCheckoutController(dependencies.bookingCheckout),
  dependencies.middleware,
);
