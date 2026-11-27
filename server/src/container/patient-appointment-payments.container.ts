import { PatientAppointmentPaymentsController } from "@presentation/controllers/patient-appointment-payments.controller.ts";
import { PatientAppointmentPaymentsRouter } from "@presentation/routes/patient-appointment-payments.routes.ts";
import { patientBookingDependencies as dependencies } from "@container/patient-booking.dependencies.ts";

export const patientAppointmentPaymentsRouter =
  PatientAppointmentPaymentsRouter(
    new PatientAppointmentPaymentsController(
      dependencies.appointmentPayments,
      dependencies.bookingCheckout,
    ),
    dependencies.middleware,
  );
