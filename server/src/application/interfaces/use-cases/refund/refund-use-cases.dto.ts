import type { RefundDestination } from "@domain/enum/refund-destination.enum.ts";
import type { RefundStatus } from "@domain/enum/refund-status.enum.ts";

export interface RequestRefundInput {
  appointmentId: string;
  patientId: string;
  idempotencyKey: string;
  reason: string;
  destination: RefundDestination;
}

export interface ReviewRefundInput {
  id: string;
  actorId: string;
  clinicId: string;
  status: RefundStatus.REJECTED | RefundStatus.APPROVED;
}
