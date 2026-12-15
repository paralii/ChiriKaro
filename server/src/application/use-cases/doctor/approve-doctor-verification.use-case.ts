import { DomainError } from "@domain/error/DomainError.ts";
import type { IDoctorRepository } from "@application/interfaces/repositories/IDoctorRepository.ts";
import type { IApproveDoctorVerificationUseCase } from "@application/interfaces/use-cases/doctor/IApproveDoctorVerificationUseCase.ts";
import type { DoctorOnboardingDto } from "@application/dto/doctor/doctor-onboarding.dto.ts";
import {
  BadRequestError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { toDoctorOnboardingDTO } from "@application/mappers/doctor-onboarding.mapper.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";

export class ApproveDoctorVerificationUseCase implements IApproveDoctorVerificationUseCase {
  constructor(
    private readonly _doctorRepository: IDoctorRepository,
    private readonly _notifications?: ICreateNotificationUseCase,
  ) {}

  async execute(
    doctorId: string,
    clinicId: string,
  ): Promise<DoctorOnboardingDto> {
    if (!/^[a-f\d]{24}$/i.test(doctorId) || !/^[a-f\d]{24}$/i.test(clinicId))
      throw new BadRequestError("Doctor or clinic id is invalid");
    const doctor = await this._doctorRepository.findByIdAndClinic(
      doctorId,
      clinicId,
    );
    if (!doctor) throw new NotFoundError("Doctor verification profile");
    try {
      doctor.approveVerification();
    } catch (error) {
      if (error instanceof DomainError)
        throw new ValidationError(error.message);
      throw error;
    }
    const saved = await this._doctorRepository.save(doctor);
    try {
      await this._notifications?.execute({
        userId: saved.userId,
        type: NotificationType.DOCTOR_VERIFICATION_APPROVED,
        title: "Doctor profile approved",
        message: "Your clinic approved your verification. Your doctor profile is ready for the next onboarding steps.",
        targetPath: "/doctor/dashboard",
        eventKey: `doctor:${saved.userId}:verification:approved:${saved.updatedAt.getTime()}`,
      });
    } catch {
      // The verification decision remains saved if notification delivery fails.
    }
    return toDoctorOnboardingDTO(saved);
  }
}
