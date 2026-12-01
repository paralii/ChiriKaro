import type { DoctorOnboardingDto } from "@application/dto/doctor/doctor-onboarding.dto.ts";

export interface IDeleteDoctorDocumentUseCase {
  execute(
    userId: string,
    clinicId: string,
    documentType: string,
  ): Promise<DoctorOnboardingDto>;
}
