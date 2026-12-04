import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { normalizeValidatedEmail } from "@shared/utils/email-validation.ts";
import { OTP_CONSTANTS } from "@shared/constants/otp.constants.ts";
import type { RequestEmailChangeDto } from "@application/dto/auth/request-email-change.dto.ts";
import type { IRequestEmailChangeUseCase } from "@application/interfaces/use-cases/auth/IRequestEmailChangeUseCase.ts";
import type { IUserRepository } from "@application/interfaces/repositories/IUserRepository.ts";
import type { IOtpRepository } from "@application/interfaces/repositories/IOtpRepository.ts";
import type { IOtpService } from "@application/interfaces/services/IOtpService.ts";
import type { IPasswordService } from "@application/interfaces/services/IPasswordService.ts";
import type { IEmailService } from "@application/interfaces/services/IEmailService.ts";

export class RequestEmailChangeUseCase implements IRequestEmailChangeUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly otpRepository: IOtpRepository,
    private readonly otpService: IOtpService,
    private readonly passwordService: IPasswordService,
    private readonly emailService: IEmailService,
  ) {}

  async execute(dto: RequestEmailChangeDto): Promise<void> {
    const newEmail = normalizeValidatedEmail(dto.newEmail);
    if (!newEmail) throw new ValidationError("Enter a valid email address");
    const user = await this.users.findById(dto.userId);
    if (!user) throw new NotFoundError("User");
    if (newEmail === user.email)
      throw new BadRequestError("This is already your account email");
    if (await this.users.existsByEmail(newEmail))
      throw new ConflictError("Email is already registered");
    if (user.passwordHash) {
      if (typeof dto.currentPassword !== "string" || !dto.currentPassword)
        throw new BadRequestError("Enter your current password to continue");
      if (
        !(await this.passwordService.compare(
          dto.currentPassword,
          user.passwordHash,
        ))
      )
        throw new BadRequestError("Current password is incorrect");
    }

    const { code, codeHash, expiresAt } = this.otpService.generate();
    const key = `email-change:${user.id}`;
    await this.otpRepository.save(
      key,
      { codeHash, expiresAt, newEmail },
      OTP_CONSTANTS.OTP_TTL_MINUTES * 60,
    );
    try {
      await this.emailService.sendOtpEmail(
        newEmail,
        user.name,
        code,
        "email-change",
      );
    } catch {
      await this.otpRepository.delete(key);
      throw new BadRequestError(
        "Could not send the verification code. Please try again.",
      );
    }
  }
}
