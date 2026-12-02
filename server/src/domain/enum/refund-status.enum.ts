export enum RefundStatus {
  PENDING_REVIEW = "PENDING_REVIEW",
  REJECTED = "REJECTED",
  APPROVED = "APPROVED",
  PROCESSING = "PROCESSING",
  SUCCEEDED = "SUCCEEDED",
  FAILED = "FAILED",
}

export const REFUND_TERMINAL_STATUSES: readonly RefundStatus[] = [
  RefundStatus.REJECTED,
  RefundStatus.SUCCEEDED,
  RefundStatus.FAILED,
];
