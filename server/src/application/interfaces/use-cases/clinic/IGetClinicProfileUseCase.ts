import type { ClinicProfileDto } from "@application/dto/clinic/clinic-profile.dto.ts";

export interface IGetClinicProfileUseCase {
  execute(clinicId: string): Promise<ClinicProfileDto>;
}
