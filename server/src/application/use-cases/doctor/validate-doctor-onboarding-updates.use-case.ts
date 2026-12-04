import type { Clinic } from "@domain/entities/clinic.entity.ts";
import type { IValidateDoctorOnboardingUpdatesUseCase } from "@application/interfaces/use-cases/doctor/IValidateDoctorOnboardingUpdatesUseCase.ts";
import type { DoctorOnboardingStep } from "@application/dto/doctor/doctor-onboarding.dto.ts";
import { ValidationError } from "@shared/errors/index.ts";
import { findWorkingHoursOutsideClinic } from "@domain/policies/working-hours.policy.ts";

const STEP_FIELDS: Record<DoctorOnboardingStep, string[]> = {
  basic: ["firstName", "lastName", "gender", "dateOfBirth"],
  professional: [
    "professionalTitle",
    "qualifications",
    "yearsOfExperience",
    "registrationNumber",
    "registrationAuthority",
  ],
  practice: ["specializations", "procedures", "workingHours"],
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const validateStringList = (value: unknown, field: string): string[] => {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string"))
    throw new ValidationError(`${field} must be an array of strings`);
  return value as string[];
};

export class ValidateDoctorOnboardingUpdatesUseCase implements IValidateDoctorOnboardingUpdatesUseCase {
  execute(step: unknown, updates: unknown, clinic?: Clinic): void {
    if (typeof step !== "string" || !Object.hasOwn(STEP_FIELDS, step))
      throw new ValidationError("Onboarding step is invalid");
    if (!isRecord(updates) || Object.keys(updates).length === 0)
      throw new ValidationError(
        "Onboarding updates must be a non-empty object",
      );
    const fields = STEP_FIELDS[step as DoctorOnboardingStep];
    if (Object.keys(updates).some((field) => !fields.includes(field)))
      throw new ValidationError(
        `Updates contain fields outside the ${step} step`,
      );

    if (step !== "practice") return;
    if (updates.specializations !== undefined) {
      const selected = validateStringList(
        updates.specializations,
        "specializations",
      );
      if (clinic) {
        const available = new Set(
          clinic.specializations.map((item) => item.trim().toLocaleLowerCase()),
        );
        if (
          selected.some(
            (item) => !available.has(item.trim().toLocaleLowerCase()),
          )
        )
          throw new ValidationError(
            "Doctor specializations must be selected from the clinic specializations",
          );
      }
    }
    if (updates.procedures !== undefined)
      validateStringList(updates.procedures, "procedures");
    if (updates.workingHours !== undefined) {
      if (
        !Array.isArray(updates.workingHours) ||
        updates.workingHours.some((hour) => !isRecord(hour))
      )
        throw new ValidationError(
          "workingHours must be an array of working hour objects",
        );
      const days = [
        "MONDAY",
        "TUESDAY",
        "WEDNESDAY",
        "THURSDAY",
        "FRIDAY",
        "SATURDAY",
        "SUNDAY",
      ];
      const hours = updates.workingHours as Record<string, unknown>[];
      for (const hour of hours) {
        if (
          Object.keys(hour).some(
            (field) =>
              !["day", "isOpen", "startTime", "endTime"].includes(field),
          ) ||
          typeof hour.day !== "string" ||
          !days.includes(hour.day) ||
          typeof hour.isOpen !== "boolean" ||
          typeof hour.startTime !== "string" ||
          typeof hour.endTime !== "string"
        )
          throw new ValidationError("workingHours contains an invalid entry");
      }
      if (clinic) {
        const conflict = findWorkingHoursOutsideClinic(
          hours as never,
          clinic.workingHours,
        );
        if (conflict)
          throw new ValidationError(
            `Doctor working hours for ${conflict.day} must be within clinic working hours`,
          );
      }
    }
  }
}
