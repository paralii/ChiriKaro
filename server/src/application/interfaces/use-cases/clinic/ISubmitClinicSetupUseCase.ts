import type { ClinicProfileDto } from "@application/dto/clinic/clinic-profile.dto.ts";

export interface ISubmitClinicSetupUseCase {
  execute(clinicId: string): Promise<ClinicProfileDto>;
}
