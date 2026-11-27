import { Router } from "express";
import type { RequestHandler } from "express";
import type { PatientBookingCheckoutController } from "@presentation/controllers/patient-booking-checkout.controller.ts";
import { API_ROUTES } from "@presentation/config/apiRoutes.ts";

export function PatientBookingCheckoutRouter(
  controller: PatientBookingCheckoutController,
  middleware: {
    authenticate: RequestHandler;
    authorizePatient: RequestHandler;
  },
): Router {
  const router = Router();
  router.post(
    API_ROUTES.PATIENT.BOOKING_PAYMENT_ORDER,
    middleware.authenticate,
    middleware.authorizePatient,
    controller.createOrder,
  );
  router.post(
    API_ROUTES.PATIENT.BOOKING_PAYMENT_VERIFY,
    middleware.authenticate,
    middleware.authorizePatient,
    controller.verify,
  );
  router.post(
    API_ROUTES.PATIENT.BOOKING_PAYMENT_TEST_CONFIRM,
    middleware.authenticate,
    middleware.authorizePatient,
    controller.testConfirm,
  );
  router.get(
    API_ROUTES.PATIENT.BOOKING_PAYMENT_STATUS,
    middleware.authenticate,
    middleware.authorizePatient,
    controller.status,
  );
  return router;
}
