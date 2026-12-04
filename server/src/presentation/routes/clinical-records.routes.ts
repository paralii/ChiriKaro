import { Router } from "express";
import type { RequestHandler } from "express";
import type { PatientHealthRecordController } from "@presentation/controllers/patient-health-record.controller.ts";
import type { ClinicalFollowUpController } from "@presentation/controllers/clinical-follow-up.controller.ts";
import type { TreatmentPlanController } from "@presentation/controllers/treatment-plan.controller.ts";
import { API_ROUTES } from "@presentation/config/apiRoutes.ts";
import express from "express";
export function DoctorClinicalRecordsRouter(
  records: PatientHealthRecordController,
  followUps: ClinicalFollowUpController,
  plans: TreatmentPlanController,
  auth: RequestHandler,
  doctor: RequestHandler,
): Router {
  const r = Router();
  r.get(
    API_ROUTES.DOCTOR.CONSULTATION_HEALTH_RECORDS,
    auth,
    doctor,
    records.listForConsultation,
  );
  r.get(
    API_ROUTES.DOCTOR.CONSULTATION_HEALTH_RECORD,
    auth,
    doctor,
    records.readForConsultation,
  );
  r.get(API_ROUTES.DOCTOR.FOLLOW_UPS, auth, doctor, followUps.listDoctor);
  r.post(
    API_ROUTES.DOCTOR.FOLLOW_UPS_FOR_CONSULTATION,
    auth,
    doctor,
    followUps.create,
  );
  r.patch(API_ROUTES.DOCTOR.FOLLOW_UP_BY_ID, auth, doctor, followUps.update);
  r.get(API_ROUTES.DOCTOR.TREATMENT_PLANS, auth, doctor, plans.listDoctor);
  r.post(
    API_ROUTES.DOCTOR.TREATMENT_PLANS_FOR_CONSULTATION,
    auth,
    doctor,
    plans.create,
  );
  r.put(API_ROUTES.DOCTOR.TREATMENT_PLAN_BY_ID, auth, doctor, plans.update);
  r.delete(API_ROUTES.DOCTOR.TREATMENT_PLAN_BY_ID, auth, doctor, plans.delete);
  r.post(API_ROUTES.DOCTOR.TREATMENT_PLAN_SUBMIT, auth, doctor, plans.submit);
  r.post(API_ROUTES.DOCTOR.TREATMENT_PLAN_REVISE, auth, doctor, plans.revise);
  r.patch(
    API_ROUTES.DOCTOR.TREATMENT_PLAN_STATUS,
    auth,
    doctor,
    plans.transition,
  );
  return r;
}
export function PatientClinicalRecordsRouter(
  records: PatientHealthRecordController,
  followUps: ClinicalFollowUpController,
  plans: TreatmentPlanController,
  auth: RequestHandler,
  patient: RequestHandler,
): Router {
  const r = Router();
  r.get(API_ROUTES.PATIENT.FOLLOW_UPS, auth, patient, followUps.listPatient);
  r.get(
    API_ROUTES.PATIENT.FOLLOW_UP_BY_ID,
    auth,
    patient,
    followUps.getPatient,
  );
  r.get(API_ROUTES.PATIENT.TREATMENT_PLANS, auth, patient, plans.listPatient);
  r.get(
    API_ROUTES.PATIENT.TREATMENT_PLAN_BY_ID,
    auth,
    patient,
    plans.getPatient,
  );
  r.patch(
    API_ROUTES.PATIENT.TREATMENT_PLAN_DECISION,
    auth,
    patient,
    plans.decidePatient,
  );
  r.get(API_ROUTES.PATIENT.HEALTH_RECORDS, auth, patient, records.list);
  r.post(
    API_ROUTES.PATIENT.HEALTH_RECORDS,
    auth,
    patient,
    express.raw({
      type: ["application/pdf", "image/jpeg", "image/png"],
      limit: "10mb",
    }),
    records.upload,
  );
  r.get(API_ROUTES.PATIENT.HEALTH_RECORD, auth, patient, records.read);
  r.delete(API_ROUTES.PATIENT.HEALTH_RECORD, auth, patient, records.remove);
  return r;
}
export function ClinicClinicalRecordsRouter(
  followUps: ClinicalFollowUpController,
  plans: TreatmentPlanController,
  auth: RequestHandler,
  personnel: RequestHandler,
): Router {
  const r = Router();
  r.get(API_ROUTES.CLINIC.FOLLOW_UPS, auth, personnel, followUps.listClinic);
  r.get(API_ROUTES.CLINIC.TREATMENT_PLANS, auth, personnel, plans.listClinic);
  r.patch(
    API_ROUTES.CLINIC.TREATMENT_PLAN_STATUS,
    auth,
    personnel,
    plans.transition,
  );
  return r;
}
