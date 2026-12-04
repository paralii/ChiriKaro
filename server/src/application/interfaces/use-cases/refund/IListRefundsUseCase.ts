import type {
  RefundFilters,
  RefundPageDTO,
} from "@application/dto/billing/financial-contracts.dto.ts";
export interface IListRefundsUseCase {
  execute(filters: RefundFilters): Promise<RefundPageDTO>;
}
