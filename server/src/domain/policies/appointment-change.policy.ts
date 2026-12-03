/** Cancellation and reschedule rules. Cutoff is measured against the appointment's UTC start. */
export const APPOINTMENT_CHANGE_POLICY = {
  cutoffHours: 24,
  maximumReschedules: 1,
  paidCancellationAutoWalletCreditHours: 24,
  paidCancellationInsideCutoff: "CLINIC_REVIEW",
  rescheduleScope: "SAME_CLINIC_AND_DOCTOR",
} as const;
