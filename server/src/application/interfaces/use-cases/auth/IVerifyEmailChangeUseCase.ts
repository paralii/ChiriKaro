import type { VerifyEmailChangeDto } from "@application/dto/auth/verify-email-change.dto.ts";

export interface IVerifyEmailChangeUseCase {
  execute(dto: VerifyEmailChangeDto): Promise<Record<string, unknown>>;
}
