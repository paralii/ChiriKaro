import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { normalizeValidatedEmail } from "@shared/utils/email-validation.ts";
import type { VerifyEmailChangeDto } from "@application/dto/auth/verify-email-change.dto.ts";
import type { IVerifyEmailChangeUseCase } from "@application/interfaces/use-cases/auth/IVerifyEmailChangeUseCase.ts";
import type { IUserRepository } from "@application/interfaces/repositories/IUserRepository.ts";
import type { IOtpRepository } from "@application/interfaces/repositories/IOtpRepository.ts";
import type { IOtpService } from "@application/interfaces/services/IOtpService.ts";

export class VerifyEmailChangeUseCase implements IVerifyEmailChangeUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly otpRepository: IOtpRepository,
    private readonly otpService: IOtpService,
  ) {}

  async execute(dto: VerifyEmailChangeDto): Promise<Record<string, unknown>> {
    const newEmail = normalizeValidatedEmail(dto.newEmail);
    if (!newEmail || typeof dto.code !== "string" || !/^\d{6}$/.test(dto.code))
      throw new ValidationError(
        "Enter a valid email address and 6-digit verification code",
      );
    const user = await this.users.findById(dto.userId);
    if (!user) throw new NotFoundError("User");
    const key = `email-change:${user.id}`;
    const challenge = await this.otpRepository.findByKey(key);
    if (
      !challenge ||
      challenge.newEmail !== newEmail ||
      challenge.expiresAt.getTime() <= Date.now()
    ) {
      if (
        challenge?.expiresAt.getTime() &&
        challenge.expiresAt.getTime() <= Date.now()
      )
        await this.otpRepository.delete(key);
      throw new BadRequestError(
        "Invalid or expired verification code. Request a new code and try again.",
      );
    }
    if (!this.otpService.verify(dto.code, challenge.codeHash))
      throw new BadRequestError("Invalid verification code");
    if (await this.users.existsByEmail(newEmail))
      throw new ConflictError("Email is already registered");
    user.changeEmail(newEmail);
    const updated = await this.users.update(user);
    await this.otpRepository.delete(key);
    return {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      clinicId: updated.clinicId,
      avatar: updated.avatar ?? null,
    };
  }
}
