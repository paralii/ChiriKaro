import type { Doctor } from "@domain/entities/doctor.entity.ts";
import type {
  DoctorAvailabilityDto,
  DoctorAvailabilitySlotsDto,
} from "@application/dto/doctor/doctor-availability.dto.ts";

export function toDoctorAvailabilityDTO(doctor: Doctor): DoctorAvailabilityDto {
  return {
    doctorId: doctor.id!,
    workingHours: doctor.workingHours,
    breaks: doctor.breaks,
    leaves: doctor.leaves,
    slotDurationMinutes: doctor.slotDurationMinutes,
    bufferTimeMinutes: doctor.bufferTimeMinutes,
    updatedAt: doctor.updatedAt,
  };
}

export function toDoctorAvailabilitySlotsDTO(
  doctor: Doctor,
): DoctorAvailabilitySlotsDto {
  return { doctorId: doctor.id!, slots: doctor.generateAvailabilitySlots() };
}
