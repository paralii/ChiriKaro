import type { DoctorVerificationStatus } from "@domain/entities/doctor.entity.ts";

export interface ClinicDoctorSpecializationDto {
  doctorId: string;
  firstName: string;
  lastName: string;
  verificationStatus: DoctorVerificationStatus;
  specializations: string[];
}

export interface UpdateClinicDoctorSpecializationsDto {
  clinicId: string;
  doctorId: string;
  specializations: unknown;
}
