import type {
  ConfigureDoctorAvailabilityDto,
  DoctorAvailabilityDto,
} from "@application/dto/doctor/doctor-availability.dto.ts";

export interface IConfigureDoctorAvailabilityUseCase {
  execute(
    input: ConfigureDoctorAvailabilityDto,
  ): Promise<DoctorAvailabilityDto>;
}
