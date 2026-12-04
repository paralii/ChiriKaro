import express, { Router } from "express";
import type { RequestHandler } from "express";
import type { ConsultationController } from "@presentation/controllers/consultation.controller.ts";
import type { PatientMedicalHistoryController } from "@presentation/controllers/patient-medical-history.controller.ts";
import type { ConsultationAttachmentController } from "@presentation/controllers/consultation-attachment.controller.ts";
import type { PrescriptionController } from "@presentation/controllers/prescription.controller.ts";
import type { AIAssistanceController } from "@presentation/controllers/ai-assistance.controller.ts";
import { API_ROUTES } from "@presentation/config/apiRoutes.ts";
export function ConsultationRouter(
  controller: ConsultationController,
  history: PatientMedicalHistoryController,
  attachments: ConsultationAttachmentController,
  prescriptions: PrescriptionController,
  auth: RequestHandler,
  doctor: RequestHandler,
  ai: AIAssistanceController,
): Router {
  const r = Router();
  r.post(API_ROUTES.DOCTOR.CONSULTATION_OPEN, auth, doctor, controller.open);
  r.get(API_ROUTES.DOCTOR.CONSULTATION_BY_ID, auth, doctor, controller.get);
  r.put(API_ROUTES.DOCTOR.CONSULTATION_BY_ID, auth, doctor, controller.save);
  r.get(
    API_ROUTES.DOCTOR.CONSULTATION_PATIENT_RECORDS,
    auth,
    doctor,
    history.history,
  );
  r.get(
    API_ROUTES.DOCTOR.CONSULTATION_PATIENT_HISTORY,
    auth,
    doctor,
    history.get,
  );
  r.put(
    API_ROUTES.DOCTOR.CONSULTATION_PATIENT_HISTORY,
    auth,
    doctor,
    history.update,
  );
  r.post(
    API_ROUTES.DOCTOR.CONSULTATION_FINALIZE,
    auth,
    doctor,
    controller.finalize,
  );
  r.get(
    API_ROUTES.DOCTOR.CONSULTATION_PRESCRIPTION_PDF,
    auth,
    doctor,
    prescriptions.doctorPdf,
  );
  r.post(
    API_ROUTES.DOCTOR.CONSULTATION_ATTACHMENTS,
    auth,
    doctor,
    express.raw({
      type: ["application/pdf", "image/jpeg", "image/png"],
      limit: "10mb",
    }),
    attachments.upload,
  );
  r.get(
    API_ROUTES.DOCTOR.CONSULTATION_ATTACHMENT,
    auth,
    doctor,
    attachments.read,
  );
  r.delete(
    API_ROUTES.DOCTOR.CONSULTATION_ATTACHMENT,
    auth,
    doctor,
    attachments.delete,
  );
  r.post(
    API_ROUTES.DOCTOR.CONSULTATION_AI_PATIENT_BRIEF,
    auth,
    doctor,
    ai.patientBrief,
  );
  r.post(API_ROUTES.DOCTOR.CONSULTATION_AI_INSIGHTS, auth, doctor, ai.insights);
  r.post(
    API_ROUTES.DOCTOR.CONSULTATION_AI_FRESHNESS,
    auth,
    doctor,
    ai.freshness,
  );
  return r;
}

export function PatientPrescriptionRouter(
  controller: PrescriptionController,
  auth: RequestHandler,
  patient: RequestHandler,
): Router {
  const r = Router();
  r.get(
    API_ROUTES.PATIENT.PRESCRIPTIONS,
    auth,
    patient,
    controller.listForPatient,
  );
  r.get(
    API_ROUTES.PATIENT.PRESCRIPTION_PDF,
    auth,
    patient,
    controller.patientPdf,
  );
  return r;
}
