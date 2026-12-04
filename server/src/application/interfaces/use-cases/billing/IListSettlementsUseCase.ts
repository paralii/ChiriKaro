import type {
  PageDTO,
  SettlementDTO,
  SettlementFilters,
} from "@application/dto/billing/billing.dto.ts";

export interface IListSettlementsUseCase {
  execute(filters: SettlementFilters): Promise<PageDTO<SettlementDTO>>;
}
