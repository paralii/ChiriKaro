import type { Clinic } from "@domain/entities/clinic.entity.ts";
import type { Doctor } from "@domain/entities/doctor.entity.ts";
import type { DoctorOnboardingStep } from "@application/dto/doctor/doctor-onboarding.dto.ts";

export interface IApplyDoctorOnboardingUpdatesUseCase {
  execute(
    doctor: Doctor,
    step: DoctorOnboardingStep,
    updates: unknown,
    clinic?: Clinic,
  ): void;
}
