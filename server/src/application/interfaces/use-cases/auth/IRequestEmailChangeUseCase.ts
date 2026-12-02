import type { RequestEmailChangeDto } from "@application/dto/auth/request-email-change.dto.ts";

export interface IRequestEmailChangeUseCase {
  execute(dto: RequestEmailChangeDto): Promise<void>;
}
