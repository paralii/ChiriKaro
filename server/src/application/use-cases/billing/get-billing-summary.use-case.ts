import type { IBillingRepository } from "@application/interfaces/repositories/IBillingRepository.ts";
import type { IGetBillingSummaryUseCase } from "@application/interfaces/use-cases/billing/IGetBillingSummaryUseCase.ts";
import type {
  BillingScope,
  BillingSummaryDTO,
} from "@application/dto/billing/billing.dto.ts";
import { validateDateRange } from "./billing.validation.ts";

export class GetBillingSummaryUseCase implements IGetBillingSummaryUseCase {
  constructor(
    private readonly repository: Pick<IBillingRepository, "getSummary">,
  ) {}
  execute(
    scope: Exclude<BillingScope, { role: "DOCTOR" }>,
    from: Date | null,
    to: Date | null,
  ): Promise<BillingSummaryDTO> {
    validateDateRange(from, to);
    return this.repository.getSummary(scope, from, to);
  }
}
