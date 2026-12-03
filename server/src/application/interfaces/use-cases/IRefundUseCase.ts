import type { RefundDTO, RefundFilters, RefundPageDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import type { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import type { RefundDestination } from "@domain/enum/refund-destination.enum.ts";

export interface IRefundUseCase {
  list(filters: RefundFilters): Promise<RefundPageDTO>;
  get(id: string, scope?: { patientId?: string; clinicId?: string }): Promise<RefundDTO>;
  request(input: { appointmentId: string; patientId: string; idempotencyKey: string; reason: string; destination: RefundDestination }): Promise<RefundDTO>;
  review(input: { id: string; actorId: string; clinicId: string; status: RefundStatus.REJECTED | RefundStatus.APPROVED }): Promise<RefundDTO>;
  issue(id: string, clinicId: string): Promise<RefundDTO>;
  retry(id: string, clinicId: string): Promise<RefundDTO>;
  handleWebhook(rawBody: Buffer, signature: string): Promise<void>;
}
