import type {
  DoctorOnboardingDto,
  UpdateDoctorOnboardingDto,
} from "@application/dto/doctor/doctor-onboarding.dto.ts";

export interface IUpdateDoctorOnboardingUseCase {
  execute(dto: UpdateDoctorOnboardingDto): Promise<DoctorOnboardingDto>;
}
