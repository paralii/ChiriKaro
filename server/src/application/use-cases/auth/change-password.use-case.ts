import { BadRequestError, NotFoundError } from "@shared/errors/index.ts";

import type { IUserRepository } from "@application/interfaces/repositories/IUserRepository.ts";
import type { IPasswordService } from "@application/interfaces/services/IPasswordService.ts";
import type { ChangePasswordDto } from "@application/dto/auth/change-password.dto.ts";
import type { IChangePasswordUseCase } from "@application/interfaces/use-cases/auth/IChangePasswordUseCase.ts";
import { assertValidNewPassword } from "@shared/utils/password.policy.ts";

export class ChangePasswordUseCase implements IChangePasswordUseCase {
  constructor(
    private readonly _userRepository: IUserRepository,
    private readonly _passwordService: IPasswordService,
  ) {}

  public async execute(dto: ChangePasswordDto): Promise<void> {
    const user = await this._userRepository.findById(dto.userId);

    if (!user) {
      throw new NotFoundError("User not found");
    }

    if (!user.passwordHash) {
      throw new BadRequestError(
        "Password change is unavailable for this account",
      );
    }

    const isPasswordValid = await this._passwordService.compare(
      dto.currentPassword,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new BadRequestError("Current password is incorrect");
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestError(
        "New password must differ from the current password",
      );
    }

    assertValidNewPassword(dto.newPassword);

    const newPasswordHash = await this._passwordService.hash(dto.newPassword);

    user.changePasswordHash(newPasswordHash);

    await this._userRepository.update(user);
  }
}
