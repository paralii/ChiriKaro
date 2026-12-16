import { PatientAppointmentsController } from "@presentation/controllers/patient-appointments.controller.ts";
import { PatientAppointmentsRouter } from "@presentation/routes/patient-appointments.routes.ts";
import { patientBookingDependencies as dependencies } from "@container/patient-booking.dependencies.ts";
import { ConsultationRepository } from "@infrastructure/repositories/consultation.repository.ts";
import { ClinicalRecordsRepository } from "@infrastructure/repositories/clinical-records.repository.ts";
import { GetPatientAppointmentOutcomeUseCase } from "@application/use-cases/patient/get-patient-appointment-outcome.use-case.ts";

export const patientAppointmentsRouter = PatientAppointmentsRouter(
  new PatientAppointmentsController(
    dependencies.createPatientAppointment,
    dependencies.listPatientAppointments,
    dependencies.getPatientAppointment,
    dependencies.cancelPatientAppointment,
    dependencies.reschedulePatientAppointment,
    new GetPatientAppointmentOutcomeUseCase(
      new ConsultationRepository(),
      new ClinicalRecordsRepository(),
    ),
  ),
  dependencies.middleware,
);
