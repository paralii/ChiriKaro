export interface IAppointmentPaymentRepository {
  hasSuccessfulPayment(
    appointmentId: string,
    patientUserId: string,
  ): Promise<boolean>;
  successfulPaymentAmount(
    appointmentId: string,
    patientUserId: string,
  ): Promise<{ amountMinor: number; eligibleForWalletCredit: boolean } | null>;
  getRefundReviewStatus(
    appointmentId: string,
  ): Promise<"NOT_REQUIRED" | "PENDING_REVIEW" | null>;
}
