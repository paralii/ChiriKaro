import type { Doctor } from "@domain/entities/doctor.entity.ts";
import type { DoctorConsultationFeeDto } from "@application/dto/doctor/doctor-consultation-fee.dto.ts";

export function toDoctorConsultationFeeDTO(
  doctor: Doctor,
): DoctorConsultationFeeDto {
  return {
    doctorId: doctor.id!,
    consultationFee: doctor.consultationFee,
    updatedAt: doctor.updatedAt,
  };
}
