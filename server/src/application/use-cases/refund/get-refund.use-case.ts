import type { IRefundRepository } from "@application/interfaces/repositories/IRefundRepository.ts";
import type { IGetRefundUseCase } from "@application/interfaces/use-cases/refund/IGetRefundUseCase.ts";
import type { RefundDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import { BadRequestError, NotFoundError } from "@shared/errors/index.ts";
const objectId = (value: string) => /^[a-f\d]{24}$/i.test(value);

export class GetRefundUseCase implements IGetRefundUseCase {
  constructor(private readonly repository: IRefundRepository) {}

  async execute(
    id: string,
    scope: { patientId?: string; clinicId?: string } = {},
  ): Promise<RefundDTO> {
    if (
      !objectId(id) ||
      (scope.patientId && !objectId(scope.patientId)) ||
      (scope.clinicId && !objectId(scope.clinicId))
    )
      throw new BadRequestError("Refund, patient, or clinic ID is invalid");
    const result = await this.repository.getById(id, scope);
    if (!result) throw new NotFoundError("Refund");
    return result;
  }
}
