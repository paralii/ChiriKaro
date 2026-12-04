import { PatientAppointmentsController } from "@presentation/controllers/patient-appointments.controller.ts";
import { PatientAppointmentsRouter } from "@presentation/routes/patient-appointments.routes.ts";
import { patientBookingDependencies as dependencies } from "@container/patient-booking.dependencies.ts";

export const patientAppointmentsRouter = PatientAppointmentsRouter(
  new PatientAppointmentsController(
    dependencies.createPatientAppointment,
    dependencies.listPatientAppointments,
    dependencies.getPatientAppointment,
    dependencies.cancelPatientAppointment,
    dependencies.reschedulePatientAppointment,
  ),
  dependencies.middleware,
);
