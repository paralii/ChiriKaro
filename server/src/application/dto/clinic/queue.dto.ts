import type { QueueEntryStatus } from "@domain/enum/queue-entry-status.enum.ts";

export interface QueueEntryDto {
  queueEntryId: string;
  tokenNumber: number;
  kind: "WALK_IN" | "APPOINTMENT";
  patientName: string;
  patientUserId?: string | null;
  appointmentId?: string | null;
  doctorName: string;
  clinicName: string;
  timeZone: string;
  localDate: string;
  status: QueueEntryStatus;
  createdAt: Date;
}

export interface QueueDayDto {
  localDate: string;
  timeZone: string;
  entries: QueueEntryDto[];
}

export interface QueueDoctorDto {
  doctorUserId: string;
  name: string;
}

export interface CheckInAppointmentOptionDto {
  appointmentId: string;
  patientName: string;
  doctorName: string;
  localStartTime: string;
  localEndTime: string;
}

export interface RegisterWalkInInput {
  clinicId: string;
  actorUserId: string;
  actorRole: string;
  doctorUserId: unknown;
  patientEmail: unknown;
  guestName: unknown;
  idempotencyKey: unknown;
}

export interface CheckInAppointmentInput {
  clinicId: string;
  actorUserId: string;
  actorRole: string;
  appointmentId: string;
}

export interface TransitionQueueEntryInput {
  clinicId: string;
  actorUserId: string;
  actorRole: string;
  queueEntryId: string;
  nextStatus: unknown;
}
