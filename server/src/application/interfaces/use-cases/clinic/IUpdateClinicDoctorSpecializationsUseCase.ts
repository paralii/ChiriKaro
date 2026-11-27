import type {
  ClinicDoctorSpecializationDto,
  UpdateClinicDoctorSpecializationsDto,
} from "@application/dto/clinic/clinic-doctor-specialization.dto.ts";

export interface IUpdateClinicDoctorSpecializationsUseCase {
  execute(
    dto: UpdateClinicDoctorSpecializationsDto,
  ): Promise<ClinicDoctorSpecializationDto>;
}
