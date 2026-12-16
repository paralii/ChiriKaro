import { Router } from "express";
import type { RequestHandler } from "express";
import type { PatientAppointmentsController } from "@presentation/controllers/patient-appointments.controller.ts";
import { API_ROUTES } from "@presentation/config/apiRoutes.ts";

export function PatientAppointmentsRouter(
  controller: PatientAppointmentsController,
  middleware: {
    authenticate: RequestHandler;
    authorizePatient: RequestHandler;
  },
): Router {
  const router = Router();
  router.get(
    API_ROUTES.PATIENT.APPOINTMENTS,
    middleware.authenticate,
    middleware.authorizePatient,
    controller.list,
  );
  router.get(
    API_ROUTES.PATIENT.APPOINTMENT_BY_ID,
    middleware.authenticate,
    middleware.authorizePatient,
    controller.get,
  );
  router.get(
    API_ROUTES.PATIENT.APPOINTMENT_OUTCOME,
    middleware.authenticate,
    middleware.authorizePatient,
    controller.getOutcome,
  );
  router.post(
    API_ROUTES.PATIENT.APPOINTMENT_CANCEL,
    middleware.authenticate,
    middleware.authorizePatient,
    controller.cancel,
  );
  router.post(
    API_ROUTES.PATIENT.APPOINTMENT_RESCHEDULE,
    middleware.authenticate,
    middleware.authorizePatient,
    controller.reschedule,
  );
  return router;
}
