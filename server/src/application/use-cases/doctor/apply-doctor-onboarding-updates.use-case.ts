import { DomainError } from "@domain/error/DomainError.ts";
import { Doctor } from "@domain/entities/doctor.entity.ts";
import type { Clinic } from "@domain/entities/clinic.entity.ts";
import type {
  DoctorGender,
  DoctorWorkingHour,
} from "@domain/entities/doctor.entity.ts";
import type { DoctorOnboardingStep } from "@application/dto/doctor/doctor-onboarding.dto.ts";
import type { IApplyDoctorOnboardingUpdatesUseCase } from "@application/interfaces/use-cases/doctor/IApplyDoctorOnboardingUpdatesUseCase.ts";
import { ValidationError } from "@shared/errors/index.ts";
import { isCalendarDate } from "@shared/utils/calendar-date.ts";

type Updates = Record<string, unknown>;

export class ApplyDoctorOnboardingUpdatesUseCase implements IApplyDoctorOnboardingUpdatesUseCase {
  execute(
    doctor: Doctor,
    step: DoctorOnboardingStep,
    value: unknown,
    clinic?: Clinic,
  ): void {
    const updates = value as Updates;
    try {
      if (step === "basic") this.updateBasic(doctor, updates);
      if (step === "professional") this.updateProfessional(doctor, updates);
      if (step === "practice") {
        this.updatePractice(doctor, updates);
        if (updates.workingHours !== undefined && clinic) {
          doctor.configureAvailability({
            workingHours: doctor.workingHours,
            breaks: doctor.breaks,
            slotDurationMinutes: doctor.slotDurationMinutes,
            bufferTimeMinutes: doctor.bufferTimeMinutes,
          });
        }
      }
    } catch (error) {
      if (error instanceof DomainError)
        throw new ValidationError(error.message);
      throw error;
    }
  }

  private updateBasic(doctor: Doctor, updates: Updates): void {
    if (
      updates.firstName !== undefined &&
      typeof updates.firstName !== "string"
    )
      throw new ValidationError("firstName must be a string");
    if (updates.lastName !== undefined && typeof updates.lastName !== "string")
      throw new ValidationError("lastName must be a string");
    const genders = ["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"];
    if (
      updates.gender !== undefined &&
      updates.gender !== null &&
      (typeof updates.gender !== "string" || !genders.includes(updates.gender))
    )
      throw new ValidationError("gender is invalid");
    let dateOfBirth: Date | null | undefined;
    if (updates.dateOfBirth !== undefined) {
      if (updates.dateOfBirth === null) dateOfBirth = null;
      else if (
        typeof updates.dateOfBirth === "string" &&
        isCalendarDate(updates.dateOfBirth)
      )
        dateOfBirth = new Date(`${updates.dateOfBirth}T00:00:00.000Z`);
      else
        throw new ValidationError(
          "dateOfBirth must be an ISO date string or null",
        );
      if (dateOfBirth && Number.isNaN(dateOfBirth.getTime()))
        throw new ValidationError("dateOfBirth must be a valid date");
      if (dateOfBirth && this.age(dateOfBirth) < 18)
        throw new ValidationError("Doctors must be at least 18 years old");
    }
    doctor.updateBasicInformation({
      ...(typeof updates.firstName === "string"
        ? { firstName: updates.firstName }
        : {}),
      ...(typeof updates.lastName === "string"
        ? { lastName: updates.lastName }
        : {}),
      ...(updates.gender !== undefined
        ? {
            gender:
              updates.gender === null ? null : (updates.gender as DoctorGender),
          }
        : {}),
      ...(dateOfBirth !== undefined ? { dateOfBirth } : {}),
    });
  }

  private updateProfessional(doctor: Doctor, updates: Updates): void {
    for (const field of [
      "professionalTitle",
      "registrationNumber",
      "registrationAuthority",
    ] as const) {
      if (
        updates[field] !== undefined &&
        updates[field] !== null &&
        typeof updates[field] !== "string"
      )
        throw new ValidationError(`${field} must be a string or null`);
    }
    if (
      updates.qualifications !== undefined &&
      (!Array.isArray(updates.qualifications) ||
        updates.qualifications.some((item) => typeof item !== "string"))
    )
      throw new ValidationError("qualifications must be an array of strings");
    if (
      updates.yearsOfExperience !== undefined &&
      updates.yearsOfExperience !== null &&
      typeof updates.yearsOfExperience !== "number"
    )
      throw new ValidationError("yearsOfExperience must be a number or null");
    if (
      updates.yearsOfExperience !== undefined &&
      updates.yearsOfExperience !== null
    ) {
      if (!doctor.dateOfBirth)
        throw new ValidationError(
          "Enter date of birth before years of experience",
        );
      if (updates.yearsOfExperience > this.age(doctor.dateOfBirth) - 18)
        throw new ValidationError(
          "Years of experience cannot exceed the time since age 18",
        );
    }
    doctor.updateProfessionalInformation({
      ...(updates.professionalTitle !== undefined
        ? { professionalTitle: updates.professionalTitle as string | null }
        : {}),
      ...(updates.qualifications !== undefined
        ? { qualifications: updates.qualifications as string[] }
        : {}),
      ...(updates.yearsOfExperience !== undefined
        ? { yearsOfExperience: updates.yearsOfExperience as number | null }
        : {}),
      ...(updates.registrationNumber !== undefined
        ? { registrationNumber: updates.registrationNumber as string | null }
        : {}),
      ...(updates.registrationAuthority !== undefined
        ? {
            registrationAuthority: updates.registrationAuthority as
              string | null,
          }
        : {}),
    });
  }

  private updatePractice(doctor: Doctor, updates: Updates): void {
    doctor.updatePracticeInformation({
      ...(updates.specializations !== undefined
        ? { specializations: updates.specializations as string[] }
        : {}),
      ...(updates.procedures !== undefined
        ? { procedures: updates.procedures as string[] }
        : {}),
      ...(updates.workingHours !== undefined
        ? { workingHours: updates.workingHours as DoctorWorkingHour[] }
        : {}),
    });
  }

  private age(date: Date): number {
    const today = new Date();
    return (
      today.getUTCFullYear() -
      date.getUTCFullYear() -
      (today.getUTCMonth() < date.getUTCMonth() ||
      (today.getUTCMonth() === date.getUTCMonth() &&
        today.getUTCDate() < date.getUTCDate())
        ? 1
        : 0)
    );
  }
}
