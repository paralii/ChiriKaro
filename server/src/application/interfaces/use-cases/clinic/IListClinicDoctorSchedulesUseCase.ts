import type { ClinicDoctorScheduleDto } from "@application/dto/doctor/doctor-availability.dto.ts";

export interface IListClinicDoctorSchedulesUseCase {
  execute(clinicId: string): Promise<ClinicDoctorScheduleDto[]>;
}
