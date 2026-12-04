import type { Clinic } from "@domain/entities/clinic.entity.ts";

export interface IValidateDoctorOnboardingUpdatesUseCase {
  execute(step: unknown, updates: unknown, clinic?: Clinic): void;
}
