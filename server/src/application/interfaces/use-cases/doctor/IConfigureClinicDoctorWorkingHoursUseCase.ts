import type {
  ConfigureClinicDoctorWorkingHoursDto,
  DoctorAvailabilityDto,
} from "@application/dto/doctor/doctor-availability.dto.ts";

export interface IConfigureClinicDoctorWorkingHoursUseCase {
  executeForClinicAdmin(
    input: ConfigureClinicDoctorWorkingHoursDto,
  ): Promise<DoctorAvailabilityDto>;
}
