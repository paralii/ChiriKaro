import type { AppointmentStatus } from "@domain/enum/appointment-status.enum.ts";

export interface CreateAppointmentInput {
  patientUserId: string;
  listingId: string;
  date: unknown;
  startsAt: unknown;
  idempotencyKey: unknown;
}

export interface AppointmentDTO {
  appointmentId: string;
  reference: string;
  listingId: string;
  clinicName: string;
  doctorName: string;
  localDate: string;
  timeZone: string;
  startsAt: Date;
  endsAt: Date;
  localStartTime: string;
  localEndTime: string;
  feeAmountMinor: number;
  feeCurrency: string;
  status: AppointmentStatus;
  holdExpiresAt: Date;
  holdExpired: boolean;
  changeWindowOpen: boolean;
  createdAt: Date;
  rescheduleCount: number;
  changeHistory: Array<{
    type: "CANCELLED" | "RESCHEDULED";
    previousLocalDate: string;
    previousStartsAt: Date;
    previousEndsAt: Date;
    previousLocalStartTime: string;
    previousLocalEndTime: string;
    changedAt: Date;
  }>;
  cancellationRefundReviewStatus?: "NOT_REQUIRED" | "PENDING_REVIEW";
  cancellationRequest?: {
    status: "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "AUTO_APPROVED";
    reason: string;
    requestedAt: Date;
    reviewedAt: Date | null;
    reviewReason: string | null;
    refundAmountMinor: number;
  } | null;
}

export interface RescheduleAppointmentInput {
  patientUserId: string;
  appointmentId: string;
  listingId: string;
  date: unknown;
  startsAt: unknown;
}

export interface ClinicCancellationDTO {
  appointmentId: string;
  patientId: string;
  clinicId: string;
  clinicName: string;
  doctorName: string;
  startsAt: Date;
  localDate: string;
  localStartTime: string;
  amountMinor: number;
  currency: string;
  reason: string;
  requestedAt: Date;
  status: "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "AUTO_APPROVED";
}
