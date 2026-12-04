import type {
  BillingScope,
  BillingSummaryDTO,
} from "@application/dto/billing/billing.dto.ts";

export interface IGetBillingSummaryUseCase {
  execute(
    scope: Exclude<BillingScope, { role: "DOCTOR" }>,
    from: Date | null,
    to: Date | null,
  ): Promise<BillingSummaryDTO>;
}
