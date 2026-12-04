import type { IRefundRepository } from "@application/interfaces/repositories/IRefundRepository.ts";
import type { IListRefundsUseCase } from "@application/interfaces/use-cases/refund/IListRefundsUseCase.ts";
import type {
  RefundFilters,
  RefundPageDTO,
} from "@application/dto/billing/financial-contracts.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";
const objectId = (value: string) => /^[a-f\d]{24}$/i.test(value);

export class ListRefundsUseCase implements IListRefundsUseCase {
  constructor(private readonly repository: IRefundRepository) {}

  async execute(filters: RefundFilters): Promise<RefundPageDTO> {
    if (
      !Number.isSafeInteger(filters.page) ||
      filters.page < 1 ||
      !Number.isSafeInteger(filters.limit) ||
      filters.limit < 1 ||
      filters.limit > 100
    )
      throw new BadRequestError(
        "Page must be positive and limit must be between 1 and 100",
      );
    if (filters.patientId && !objectId(filters.patientId))
      throw new BadRequestError("Patient ID is invalid");
    return this.repository.list(filters);
  }
}
