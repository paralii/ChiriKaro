import type { DoctorAvailabilitySlotsDto } from "@application/dto/doctor/doctor-availability.dto.ts";

export interface IGenerateDoctorAvailabilitySlotsUseCase {
  execute(
    userId: string,
    clinicId: string,
  ): Promise<DoctorAvailabilitySlotsDto>;
}
