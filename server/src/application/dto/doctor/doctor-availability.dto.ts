import type {
  DoctorAvailabilitySlot,
  DoctorBreak,
  DoctorLeave,
  DoctorVerificationStatus,
  DoctorWorkingHour,
} from "@domain/entities/doctor.entity.ts";

export type DoctorLeaveDto = DoctorLeave;

export interface DoctorAvailabilityDto {
  doctorId: string;
  workingHours: DoctorWorkingHour[];
  breaks: DoctorBreak[];
  leaves: DoctorLeave[];
  slotDurationMinutes: number;
  bufferTimeMinutes: number;
  updatedAt: Date;
}

export interface ConfigureDoctorAvailabilityDto {
  userId: string;
  clinicId: string;
  updates: unknown;
}

export interface ConfigureClinicDoctorWorkingHoursDto {
  clinicId: string;
  doctorId: string;
  workingHours: unknown;
}

export interface ClinicDoctorScheduleDto {
  doctorId: string;
  firstName: string;
  lastName: string;
  verificationStatus: DoctorVerificationStatus;
  workingHours: DoctorWorkingHour[];
}

export interface DoctorAvailabilitySlotsDto {
  doctorId: string;
  slots: DoctorAvailabilitySlot[];
}

export interface DatedDoctorAvailabilityDto {
  clinicTimeZone: string;
  localDate: string;
  slots: Array<{
    startAt: Date;
    endAt: Date;
    localStartTime: string;
    localEndTime: string;
  }>;
}
