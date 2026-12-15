import { Clinic } from "@domain/entities/clinic.entity.ts";
import { User } from "@domain/entities/user.entity.ts";
import { ClinicStatus } from "@domain/enum/clinic-status.enum.ts";
import { Role } from "@domain/value-objects/Role.ts";
import { defaultProfileAvatar } from "@application/constants/default-profile-avatars.ts";

import {
  ConflictError,
  InternalServerError,
  ValidationError,
} from "@shared/errors/index.ts";

import type { IRegisterClinicUseCase } from "@application/interfaces/use-cases/clinic/IRegisterClinicUseCase.ts";
import type {
  RegisterClinicDto,
  RegisterClinicResultDto,
} from "@application/dto/clinic/register-clinic.dto.ts";

import type { IClinicRepository } from "@application/interfaces/repositories/IClinicRepository.ts";
import type { IUserRepository } from "@application/interfaces/repositories/IUserRepository.ts";
import type { IOtpRepository } from "@application/interfaces/repositories/IOtpRepository.ts";
import type { IPasswordService } from "@application/interfaces/services/IPasswordService.ts";
import type { IOtpService } from "@application/interfaces/services/IOtpService.ts";
import type { IEmailService } from "@application/interfaces/services/IEmailService.ts";
import { assertValidNewPassword } from "@shared/utils/password.policy.ts";
import { normalizeValidatedEmail } from "@shared/utils/email-validation.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import { UserStatus } from "@domain/enum/user-statues.enum.ts";

export class RegisterClinicUseCase implements IRegisterClinicUseCase {
  constructor(
    private readonly _clinicRepository: IClinicRepository,
    private readonly _userRepository: IUserRepository,
    private readonly _passwordService: IPasswordService,
    private readonly _otpService: IOtpService,
    private readonly _otpRepository: IOtpRepository,
    private readonly _emailService: IEmailService,
    private readonly _notifications?: ICreateNotificationUseCase,
  ) {}

  public async execute(
    dto: RegisterClinicDto,
  ): Promise<RegisterClinicResultDto> {
    if (
      !dto ||
      typeof dto !== "object" ||
      !dto.admin ||
      typeof dto.admin !== "object" ||
      !dto.clinic ||
      typeof dto.clinic !== "object"
    ) {
      throw new ValidationError(
        "Clinic and administrator details are required",
      );
    }
    const { admin, clinic } = dto;
    if (
      typeof admin.name !== "string" ||
      admin.name.trim().length < 2 ||
      admin.name.trim().length > 100
    ) {
      throw new ValidationError(
        "Administrator name must be between 2 and 100 characters",
      );
    }
    if (
      typeof clinic.name !== "string" ||
      clinic.name.trim().length < 2 ||
      clinic.name.trim().length > 150
    ) {
      throw new ValidationError(
        "Clinic name must be between 2 and 150 characters",
      );
    }
    const email = normalizeValidatedEmail(admin.email);
    if (!email)
      throw new ValidationError("Enter a valid administrator email address");

    if (await this._userRepository.existsByEmail(email)) {
      throw new ConflictError("Email is already registered");
    }

    assertValidNewPassword(admin.password);

    const passwordHash = await this._passwordService.hash(admin.password);

    const newClinic = Clinic.create({
      ...clinic,
      status: ClinicStatus.PENDING,
    });

    const savedClinic = await this._clinicRepository.save(newClinic);

    const newAdmin = User.create({
      name: admin.name,
      email,
      role: Role.CLINIC_ADMIN,
      avatar: defaultProfileAvatar(Role.CLINIC_ADMIN),
      clinicId: savedClinic.id,
      passwordHash,
      isEmailVerified: false,
    });

    let savedAdmin: User;

    try {
      savedAdmin = await this._userRepository.save(newAdmin);
    } catch (error) {
      await this._clinicRepository.deleteById(savedClinic.id!);
      throw error;
    }

    savedClinic.assignAdmin(savedAdmin.id);

    const finalClinic = await this._clinicRepository.save(savedClinic);

    const { code, codeHash, expiresAt } = this._otpService.generate();

    const otpKey = `registration-otp:${savedAdmin.id}`;

    const ttlSeconds = Math.max(
      1,
      Math.floor((expiresAt.getTime() - Date.now()) / 1000),
    );

    await this._otpRepository.save(otpKey, { codeHash, expiresAt }, ttlSeconds);

    try {
      await this._emailService.sendOtpEmail(
        savedAdmin.email,
        savedAdmin.name,
        code,
        "registration",
      );
    } catch {
      await this._otpRepository.delete(otpKey);

      throw new InternalServerError(
        "Clinic registered, but verification email could not be sent. Please request a new code.",
      );
    }

    if (this._notifications) {
      const superAdmins = await this._userRepository
        .findByRole(Role.SUPER_ADMIN)
        .catch(() => []);
      await Promise.all(
        superAdmins
          .filter((user) => user.status === UserStatus.ACTIVE)
          .map(async (user) => {
            try {
              await this._notifications!.execute({
                userId: user.id,
                type: NotificationType.CLINIC_APPLICATION_SUBMITTED,
                title: "New clinic application",
                message: `${finalClinic.name} submitted a clinic application for review.`,
                targetPath: "/app/pending",
                eventKey: `clinic:${finalClinic.id}:submitted:${user.id}`,
              });
            } catch {
              // The clinic registration remains complete if notification delivery fails.
            }
          }),
      );
    }

    return {
      clinic: {
        id: finalClinic.id!,
        name: finalClinic.name,
        address: finalClinic.address ?? null,
        city: finalClinic.city ?? null,
        state: finalClinic.state ?? null,
        pincode: finalClinic.pincode ?? null,
        phone: finalClinic.phone ?? null,
        contactEmail: finalClinic.contactEmail ?? null,
        registrationNumber: finalClinic.registrationNumber ?? null,
        status: finalClinic.status,
        createdAt: finalClinic.createdAt,
      },
      admin: {
        id: savedAdmin.id,
        name: savedAdmin.name,
        email: savedAdmin.email,
        role: savedAdmin.role,
        clinicId: savedAdmin.clinicId,
      },
      message:
        "Clinic registered and pending approval. Please verify your email.",
    };
  }
}
