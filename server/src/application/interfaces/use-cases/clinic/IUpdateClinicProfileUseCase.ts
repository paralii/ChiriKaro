import type {
  ClinicProfileDto,
  UpdateClinicProfileDto,
} from "@application/dto/clinic/clinic-profile.dto.ts";

export interface IUpdateClinicProfileUseCase {
  execute(dto: UpdateClinicProfileDto): Promise<ClinicProfileDto>;
}
