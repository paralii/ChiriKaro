export const API_ROUTES = {
  SEARCH: {
    BASE: "/api/search",
    DIRECTORY: "/directory",
    DIRECTORY_AVAILABILITY: "/directory/:listingId/availability",
    DIRECTORY_CLINIC_PROFILE: "/directory/:listingId/clinic-profile",
    DIRECTORY_DOCTOR_PROFILE: "/directory/:listingId/doctor-profile",
  },

  AUTH: {
    BASE: "/api/auth",

    LOGIN: "/login",
    REGISTER: "/register",
    VERIFY_OTP: "/verify-otp",
    RESEND_OTP: "/resend-otp",
    FORGOT_PASSWORD: "/forgot-password",
    RESET_PASSWORD: "/reset-password",
    CHANGE_PASSWORD: "/change-password",
    REQUEST_EMAIL_CHANGE: "/email-change/request",
    VERIFY_EMAIL_CHANGE: "/email-change/verify",
    PROFILE: "/profile",
    PROFILE_AVATAR: "/profile/avatar",
    REFRESH_TOKEN: "/refresh-token",
    LOGOUT: "/logout",
    GOOGLE: "/google",
    GOOGLE_CALLBACK: "/google/callback",
  },

  SUPER_ADMIN: {
    BASE: "/api/super-admin",

    CLINICS: "/clinics",
    CLINIC_DETAILS: "/clinics/:id",
    CLINIC_DOCUMENTS: "/clinics/:id/documents",
    CLINIC_DOCUMENT_BY_TYPE: "/clinics/:id/documents/:documentType",
    CLINIC_STATUS: "/clinics/:id/status",
    PATIENTS: "/patients",
    PATIENT_STATUS: "/patients/:id/status",
    PATIENT_DETAILS: "/patients/:id",
    DOCTORS: "/doctors",
    DOCTOR_DETAILS: "/doctors/:id",

    STATISTICS: "/statistics",
  },

  DOCTOR: {
    BASE: "/api/doctor",

    PROFILE: "/profile",

    ONBOARDING: "/onboarding",
    ONBOARDING_STEP: "/onboarding/:step",
    ONBOARDING_DOCUMENTS: "/onboarding/documents",
    ONBOARDING_DOCUMENT_BY_TYPE: "/onboarding/documents/:documentType",

    VERIFICATION: "/verification",
    VERIFICATION_SUBMIT: "/verification/submit",

    CONSULTATION_FEE: "/consultation-fee",
    CONSULTATION_FEE_REQUESTS: "/consultation-fee/requests",
    CONSULTATIONS: "/consultations",
    CONSULTATION_OPEN: "/consultations/queue/:queueEntryId",
    CONSULTATION_BY_ID: "/consultations/:consultationId",
    CONSULTATION_PATIENT_HISTORY:
      "/consultations/patients/:patientUserId/history",
    CONSULTATION_PATIENT_RECORDS:
      "/consultations/patients/:patientUserId/records",
    CONSULTATION_HEALTH_RECORDS:
      "/consultations/:consultationId/health-records",
    CONSULTATION_HEALTH_RECORD:
      "/consultations/:consultationId/health-records/:recordId",
    CONSULTATION_FINALIZE: "/consultations/:consultationId/finalize",
    CONSULTATION_PRESCRIPTION_PDF:
      "/consultations/:consultationId/prescription.pdf",
    CONSULTATION_ATTACHMENTS: "/consultations/:consultationId/attachments",
    CONSULTATION_ATTACHMENT:
      "/consultations/:consultationId/attachments/:attachmentId",
    CONSULTATION_AI_SYMPTOM_ANALYSIS:
      "/consultations/:consultationId/ai/symptom-analysis",
    CONSULTATION_AI_PATIENT_BRIEF:
      "/consultations/:consultationId/ai/patient-brief",
    CONSULTATION_AI_INSIGHTS: "/consultations/:consultationId/ai/insights",
    CONSULTATION_AI_FRESHNESS:
      "/consultations/:consultationId/ai/:feature/freshness",
    FOLLOW_UPS: "/follow-ups",
    FOLLOW_UPS_FOR_CONSULTATION: "/consultations/:consultationId/follow-ups",
    FOLLOW_UP_BY_ID: "/follow-ups/:followUpId",
    TREATMENT_PLANS: "/treatment-plans",
    TREATMENT_PLANS_FOR_CONSULTATION:
      "/consultations/:consultationId/treatment-plans",
    TREATMENT_PLAN_BY_ID: "/treatment-plans/:planId",
    TREATMENT_PLAN_SUBMIT: "/treatment-plans/:planId/submit",
    TREATMENT_PLAN_REVISE: "/treatment-plans/:planId/revise",
    TREATMENT_PLAN_STATUS: "/treatment-plans/:planId/status",

    AVAILABILITY: "/availability",
    AVAILABILITY_SLOTS: "/availability/slots",
    LEAVES: "/leaves",
    LEAVE_BY_START_DATE: "/leaves/:startDate",
  },

  PATIENT: {
    BASE: "/api/patient",

    PROFILE: "/profile",
    DASHBOARD: "/dashboard",
    APPOINTMENTS: "/appointments",
    APPOINTMENT_BY_ID: "/appointments/:appointmentId",
    APPOINTMENT_OUTCOME: "/appointments/:appointmentId/outcome",
    QUEUE: "/queue",
    PRESCRIPTIONS: "/prescriptions",
    PRESCRIPTION_PDF: "/prescriptions/:consultationId.pdf",
    FOLLOW_UPS: "/follow-ups",
    FOLLOW_UP_BY_ID: "/follow-ups/:followUpId",
    TREATMENT_PLANS: "/treatment-plans",
    TREATMENT_PLAN_BY_ID: "/treatment-plans/:planId",
    TREATMENT_PLAN_DECISION: "/treatment-plans/:planId/decision",
    HEALTH_RECORDS: "/health-records",
    HEALTH_RECORD: "/health-records/:recordId",
    APPOINTMENT_CANCEL: "/appointments/:appointmentId/cancel",
    APPOINTMENT_RESCHEDULE: "/appointments/:appointmentId/reschedule",
    APPOINTMENT_PAYMENT_ORDER: "/appointments/:appointmentId/payment/order",
    APPOINTMENT_PAYMENT_VERIFY: "/appointments/:appointmentId/payment/verify",
    APPOINTMENT_PAYMENT_TEST_CONFIRM:
      "/appointments/:appointmentId/payment/test-confirm",
    APPOINTMENT_PAYMENT_STATUS: "/appointments/:appointmentId/payment/status",
    BOOKING_PAYMENT_ORDER: "/booking/payment/order",
    BOOKING_PAYMENT_VERIFY: "/booking/payment/:bookingIntentId/verify",
    BOOKING_PAYMENT_TEST_CONFIRM:
      "/booking/payment/:bookingIntentId/test-confirm",
    BOOKING_PAYMENT_STATUS: "/booking/payment/:bookingIntentId/status",
    DOCTOR_RECOMMENDATIONS: "/recommendations",
    PAYMENT_WEBHOOK: "/payments/razorpay/webhook",
  },

  CLINIC: {
    BASE: "/api/clinic",

    REGISTER: "/register",
    FOLLOW_UPS: "/follow-ups",
    TREATMENT_PLANS: "/treatment-plans",
    TREATMENT_PLAN_STATUS: "/treatment-plans/:planId/status",
    DASHBOARD: "/dashboard",
    PROFILE: "/profile",
    SETUP: "/setup",
    SETUP_DOCUMENTS: "/setup/documents",
    SETUP_DOCUMENT_BY_TYPE: "/setup/documents/:documentType",
    SETUP_SUBMIT: "/setup/submit",

    DOCTORS: "/doctors",
    DOCTOR_SPECIALIZATION_ASSIGNMENTS: "/doctors/specialization-assignments",
    DOCTOR_SPECIALIZATIONS: "/doctors/:doctorId/specializations",
    DOCTOR_SCHEDULES: "/doctors/schedules",
    DOCTOR_WORKING_HOURS: "/doctors/:doctorId/working-hours",
    PENDING_VERIFICATIONS: "/doctors/pending-verification",
    DOCTOR_VERIFICATION: "/doctors/:doctorId/verification",
    DOCTOR_CONSULTATION_FEE: "/doctors/:doctorId/consultation-fee",
    DOCTOR_FEE_CHANGE_REQUESTS: "/doctor-fee-requests",
    DOCTOR_FEE_CHANGE_REQUEST: "/doctor-fee-requests/:doctorId/:requestId",
    DOCTOR_VERIFICATION_DOCUMENT:
      "/doctors/:doctorId/verification/documents/:documentType",
    DOCTOR_VERIFICATION_APPROVE: "/doctors/:doctorId/verification/approve",
    DOCTOR_VERIFICATION_REJECT: "/doctors/:doctorId/verification/reject",
    QUEUE: "/queue",
    QUEUE_STATUS: "/queue/:queueEntryId/status",
    QUEUE_DOCTORS: "/queue/doctors",
    QUEUE_APPOINTMENTS: "/queue/appointments",
    QUEUE_WALK_INS: "/queue/walk-ins",
    QUEUE_APPOINTMENT_CHECK_IN: "/queue/appointments/:appointmentId/check-in",

    INVITATIONS: "/invitations",
    PENDING_INVITATIONS: "/invitations/pending",
    RESEND_INVITATION: "/invitations/:id/resend",
  },

  INVITATION: {
    BASE: "/api/invitation",

    VALIDATE: "/validate",
    ACCEPT: "/accept",
  },
};
