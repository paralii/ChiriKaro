import { Router } from "express";
import type { RequestHandler } from "express";
import type { ClinicalRecordsController } from "@presentation/controllers/clinical-records.controller.ts";
import { API_ROUTES } from "@presentation/config/apiRoutes.ts";
import express from "express";
export function DoctorClinicalRecordsRouter(
  c: ClinicalRecordsController,
  auth: RequestHandler,
  doctor: RequestHandler,
): Router {
  const r = Router();
  r.get(
    API_ROUTES.DOCTOR.CONSULTATION_HEALTH_RECORDS,
    auth,
    doctor,
    c.listConsultationHealthRecords,
  );
  r.get(
    API_ROUTES.DOCTOR.CONSULTATION_HEALTH_RECORD,
    auth,
    doctor,
    c.readConsultationHealthRecord,
  );
  r.get(API_ROUTES.DOCTOR.FOLLOW_UPS, auth, doctor, c.listDoctorFollowUps);
  r.post(
    API_ROUTES.DOCTOR.FOLLOW_UPS_FOR_CONSULTATION,
    auth,
    doctor,
    c.createFollowUp,
  );
  r.patch(API_ROUTES.DOCTOR.FOLLOW_UP_BY_ID, auth, doctor, c.updateFollowUp);
  r.get(API_ROUTES.DOCTOR.TREATMENT_PLANS, auth, doctor, c.doctorPlans);
  r.post(
    API_ROUTES.DOCTOR.TREATMENT_PLANS_FOR_CONSULTATION,
    auth,
    doctor,
    c.createPlan,
  );
  r.put(API_ROUTES.DOCTOR.TREATMENT_PLAN_BY_ID, auth, doctor, c.updatePlan);
  r.delete(API_ROUTES.DOCTOR.TREATMENT_PLAN_BY_ID, auth, doctor, c.deletePlan);
  r.post(API_ROUTES.DOCTOR.TREATMENT_PLAN_SUBMIT, auth, doctor, c.submitPlan);
  r.post(API_ROUTES.DOCTOR.TREATMENT_PLAN_REVISE, auth, doctor, c.revisePlan);
  r.patch(
    API_ROUTES.DOCTOR.TREATMENT_PLAN_STATUS,
    auth,
    doctor,
    c.transitionPlan,
  );
  return r;
}
export function PatientClinicalRecordsRouter(
  c: ClinicalRecordsController,
  auth: RequestHandler,
  patient: RequestHandler,
): Router {
  const r = Router();
  r.get(API_ROUTES.PATIENT.FOLLOW_UPS, auth, patient, c.listFollowUps);
  r.get(API_ROUTES.PATIENT.FOLLOW_UP_BY_ID, auth, patient, c.getFollowUp);
  r.get(API_ROUTES.PATIENT.TREATMENT_PLANS, auth, patient, c.listPlans);
  r.get(
    API_ROUTES.PATIENT.TREATMENT_PLAN_BY_ID,
    auth,
    patient,
    c.getPatientPlan,
  );
  r.patch(
    API_ROUTES.PATIENT.TREATMENT_PLAN_DECISION,
    auth,
    patient,
    c.patientPlanDecision,
  );
  r.get(API_ROUTES.PATIENT.HEALTH_RECORDS, auth, patient, c.listHealthRecords);
  r.post(
    API_ROUTES.PATIENT.HEALTH_RECORDS,
    auth,
    patient,
    express.raw({
      type: ["application/pdf", "image/jpeg", "image/png"],
      limit: "10mb",
    }),
    c.uploadHealthRecord,
  );
  r.get(API_ROUTES.PATIENT.HEALTH_RECORD, auth, patient, c.readHealthRecord);
  r.delete(API_ROUTES.PATIENT.HEALTH_RECORD, auth, patient, c.removeHealthRecord);
  return r;
}
export function ClinicClinicalRecordsRouter(
  c: ClinicalRecordsController,
  auth: RequestHandler,
  personnel: RequestHandler,
): Router {
  const r = Router();
  r.get(API_ROUTES.CLINIC.FOLLOW_UPS, auth, personnel, c.listClinicFollowUps);
  r.get(API_ROUTES.CLINIC.TREATMENT_PLANS, auth, personnel, c.listClinicPlans);
  r.patch(
    API_ROUTES.CLINIC.TREATMENT_PLAN_STATUS,
    auth,
    personnel,
    c.transitionPlan,
  );
  return r;
}
