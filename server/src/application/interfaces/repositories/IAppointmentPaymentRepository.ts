export interface IAppointmentPaymentRepository {
  hasSuccessfulPayment(
    appointmentId: string,
    patientUserId: string,
  ): Promise<boolean>;
  getRefundReviewStatus(
    appointmentId: string,
  ): Promise<"NOT_REQUIRED" | "PENDING_REVIEW" | null>;
  markRefundReviewPending(appointmentId: string): Promise<void>;
}
