import type { Clinic } from "@domain/entities/clinic.entity.ts";
import type { DoctorOnboardingStep } from "@application/dto/doctor/doctor-onboarding.dto.ts";

export interface IValidateDoctorOnboardingUpdatesUseCase {
  execute(step: unknown, updates: unknown, clinic?: Clinic): void;
}
