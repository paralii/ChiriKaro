import type { AppointmentRecord } from "@domain/entities/booking-workflow.entity.ts";
import type { ClinicCancellationDTO } from "@application/dto/patient/appointment.dto.ts";

export interface AppointmentSlotReservation {
  clinicId: string;
  doctorUserId: string;
  localDate: string;
  patientUserId: string;
  appointmentId: string;
  startsAt: Date;
  endsAt: Date;
  holdExpiresAt: Date;
  status?: "PENDING_PAYMENT" | "CONFIRMED";
}

export interface IAppointmentRepository {
  findByIdempotencyKey(
    patientUserId: string,
    idempotencyKey: string,
  ): Promise<AppointmentRecord | null>;
  reserveSlot(reservation: AppointmentSlotReservation): Promise<boolean>;
  releaseSlot(reservation: AppointmentSlotReservation): Promise<void>;
  create(appointment: AppointmentRecord): Promise<AppointmentRecord>;
  findActiveOverlaps(
    clinicId: string,
    doctorUserId: string,
    localDate: string,
    startsAt: Date,
    endsAt: Date,
    now: Date,
  ): Promise<Array<{ startsAt: Date; endsAt: Date }>>;
  findForPatient(patientUserId: string): Promise<AppointmentRecord[]>;
  findOwnedById(
    appointmentId: string,
    patientUserId: string,
  ): Promise<AppointmentRecord | null>;
  findConfirmedForQueue(
    appointmentId: string,
    clinicId: string,
  ): Promise<AppointmentRecord | null>;
  findConfirmedForClinicDate(
    clinicId: string,
    localDate: string,
  ): Promise<AppointmentRecord[]>;
  completeForConsultation(
    appointmentId: string,
    clinicId: string,
    completedAt: Date,
  ): Promise<void>;
  cancelOwned(
    appointmentId: string,
    patientUserId: string,
    now: Date,
    cutoff: Date,
    reason: string,
    outcome: "AUTO_APPROVED" | "PENDING_REVIEW",
    refundAmountMinor: number,
    allowStartedCheckedIn?: boolean,
  ): Promise<AppointmentRecord | null>;
  listPendingCancellations(clinicId: string): Promise<ClinicCancellationDTO[]>;
  reviewCancellation(input: {
    appointmentId: string;
    clinicId: string;
    actorId: string;
    status: "APPROVED" | "REJECTED";
    reason?: string;
  }): Promise<AppointmentRecord | null>;
  hasSuccessfulPayment(
    appointmentId: string,
    patientUserId: string,
  ): Promise<boolean>;
  rescheduleOwned(
    appointmentId: string,
    patientUserId: string,
    now: Date,
    cutoff: Date,
    slot: AppointmentRecord["slot"],
  ): Promise<AppointmentRecord | null>;
}
