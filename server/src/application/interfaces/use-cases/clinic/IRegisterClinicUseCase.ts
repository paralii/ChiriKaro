import type {
  RegisterClinicDto,
  RegisterClinicResultDto,
} from "@application/dto/clinic/register-clinic.dto.ts";

export interface IRegisterClinicUseCase {
  execute(dto: RegisterClinicDto): Promise<RegisterClinicResultDto>;
}
