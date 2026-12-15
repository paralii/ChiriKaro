import { DomainError } from "@domain/error/DomainError.ts";
import type { IDoctorRepository } from "@application/interfaces/repositories/IDoctorRepository.ts";
import type { ISubmitDoctorVerificationUseCase } from "@application/interfaces/use-cases/doctor/ISubmitDoctorVerificationUseCase.ts";
import type { DoctorOnboardingDto } from "@application/dto/doctor/doctor-onboarding.dto.ts";
import {
  BadRequestError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { toDoctorOnboardingDTO } from "@application/mappers/doctor-onboarding.mapper.ts";
import type { IClinicRepository } from "@application/interfaces/repositories/IClinicRepository.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";

export class SubmitDoctorVerificationUseCase implements ISubmitDoctorVerificationUseCase {
  constructor(
    private readonly _doctorRepository: IDoctorRepository,
    private readonly _clinics?: IClinicRepository,
    private readonly _notifications?: ICreateNotificationUseCase,
  ) {}

  async execute(
    userId: string,
    clinicId: string,
  ): Promise<DoctorOnboardingDto> {
    if (!/^[a-f\d]{24}$/i.test(userId) || !/^[a-f\d]{24}$/i.test(clinicId))
      throw new BadRequestError("Doctor or clinic id is invalid");
    const doctor = await this._doctorRepository.findByUserId(userId);
    if (!doctor) throw new NotFoundError("Doctor onboarding profile");
    if (doctor.clinicId !== clinicId)
      throw new BadRequestError("Doctor profile belongs to another clinic");
    try {
      doctor.submitForVerification();
    } catch (error) {
      if (error instanceof DomainError)
        throw new ValidationError(error.message);
      throw error;
    }
    const saved = await this._doctorRepository.save(doctor);
    const clinic = await this._clinics?.findById(clinicId).catch(() => null);
    if (clinic?.ownerAdminId && this._notifications) {
      try {
        await this._notifications.execute({
          userId: clinic.ownerAdminId,
          type: NotificationType.DOCTOR_VERIFICATION_SUBMITTED,
          title: "Doctor verification submitted",
          message: `${saved.firstName} ${saved.lastName} submitted their profile and documents for review.`,
          targetPath: "/clinic/review-doctors",
          eventKey: `doctor:${saved.userId}:verification:submitted:${saved.updatedAt.getTime()}`,
        });
      } catch {
        // Doctor onboarding remains saved if notification delivery fails.
      }
    }
    return toDoctorOnboardingDTO(saved);
  }
}
