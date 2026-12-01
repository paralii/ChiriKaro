import { Router } from "express";
import express from "express";
import type { RequestHandler } from "express";
import { API_ROUTES } from "@presentation/config/apiRoutes.ts";

import type { ClinicController } from "@presentation/controllers/clinic.controller.ts";
import type { ClinicDoctorManagementController } from "@presentation/controllers/clinic-doctor-management.controller.ts";

export interface ClinicRouterMiddlewares {
  authenticate: RequestHandler;
  authorizeClinicAdmin: RequestHandler;
}

export function ClinicRouter(
  clinicController: ClinicController,
  doctorController: ClinicDoctorManagementController,
  middlewares: ClinicRouterMiddlewares,
): Router {
  const router = Router();
  const { authenticate, authorizeClinicAdmin } = middlewares;

  router.post(API_ROUTES.CLINIC.REGISTER, clinicController.register);

  router.get(
    API_ROUTES.CLINIC.PROFILE,
    authenticate,
    authorizeClinicAdmin,
    clinicController.getProfile,
  );

  router.patch(
    API_ROUTES.CLINIC.SETUP,
    authenticate,
    authorizeClinicAdmin,
    clinicController.updateSetup,
  );
  router.post(
    API_ROUTES.CLINIC.SETUP_DOCUMENTS,
    authenticate,
    authorizeClinicAdmin,
    express.raw({
      type: ["application/pdf", "image/jpeg", "image/png"],
      limit: "10mb",
    }),
    clinicController.uploadDocument,
  );
  router.get(
    API_ROUTES.CLINIC.SETUP_DOCUMENT_BY_TYPE,
    authenticate,
    authorizeClinicAdmin,
    clinicController.getDocument,
  );
  router.post(
    API_ROUTES.CLINIC.SETUP_SUBMIT,
    authenticate,
    authorizeClinicAdmin,
    clinicController.submitSetup,
  );

  router.patch(
    API_ROUTES.CLINIC.PROFILE,
    authenticate,
    authorizeClinicAdmin,
    clinicController.updateProfile,
  );

  router.get(
    API_ROUTES.CLINIC.DASHBOARD,
    authenticate,
    authorizeClinicAdmin,
    clinicController.getDashboard,
  );

  router.get(
    API_ROUTES.CLINIC.DOCTOR_SPECIALIZATION_ASSIGNMENTS,
    authenticate,
    authorizeClinicAdmin,
    doctorController.listDoctorSpecializations,
  );
  router.get(
    API_ROUTES.CLINIC.DOCTOR_SCHEDULES,
    authenticate,
    authorizeClinicAdmin,
    doctorController.listDoctorSchedules,
  );
  router.get(
    API_ROUTES.CLINIC.PENDING_VERIFICATIONS,
    authenticate,
    authorizeClinicAdmin,
    doctorController.listPendingVerifications,
  );
  router.get(
    API_ROUTES.CLINIC.DOCTOR_VERIFICATION,
    authenticate,
    authorizeClinicAdmin,
    doctorController.getVerificationDetails,
  );
  router.patch(
    API_ROUTES.CLINIC.DOCTOR_CONSULTATION_FEE,
    authenticate,
    authorizeClinicAdmin,
    doctorController.updateConsultationFee,
  );
  router.get(
    API_ROUTES.CLINIC.DOCTOR_FEE_CHANGE_REQUESTS,
    authenticate,
    authorizeClinicAdmin,
    doctorController.listDoctorFeeChangeRequests,
  );
  router.patch(
    API_ROUTES.CLINIC.DOCTOR_FEE_CHANGE_REQUEST,
    authenticate,
    authorizeClinicAdmin,
    doctorController.reviewDoctorFeeChangeRequest,
  );
  router.get(
    API_ROUTES.CLINIC.DOCTOR_VERIFICATION_DOCUMENT,
    authenticate,
    authorizeClinicAdmin,
    doctorController.getClinicDoctorDocument,
  );
  router.post(
    API_ROUTES.CLINIC.DOCTOR_VERIFICATION_APPROVE,
    authenticate,
    authorizeClinicAdmin,
    doctorController.approveVerification,
  );
  router.post(
    API_ROUTES.CLINIC.DOCTOR_VERIFICATION_REJECT,
    authenticate,
    authorizeClinicAdmin,
    doctorController.rejectVerification,
  );

  return router;
}
