import type {
  RefundFilters,
  RefundDTO,
  RefundPageDTO,
} from "@application/dto/billing/financial-contracts.dto.ts";
import type { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import type { RefundDestination } from "@domain/enum/refund-destination.enum.ts";

export interface IRefundRepository {
  list(filters: RefundFilters): Promise<RefundPageDTO>;
  getById(
    id: string,
    scope?: { patientId?: string; clinicId?: string },
  ): Promise<RefundDTO | null>;
  getProviderPaymentId(paymentId: string): Promise<string | null>;
  reserveFailedRefundRetry(
    paymentId: string,
    amountMinor: number,
  ): Promise<{ providerPaymentId: string | null } | null>;
  releaseFailedRefundRetry(
    paymentId: string,
    amountMinor: number,
  ): Promise<void>;
  request(input: {
    appointmentId: string;
    patientId: string;
    idempotencyKey: string;
    reason: string;
    destination: RefundDestination;
  }): Promise<RefundDTO>;
  review(input: {
    id: string;
    actorId: string;
    clinicId: string;
    status: RefundStatus.REJECTED | RefundStatus.APPROVED;
  }): Promise<RefundDTO | null>;
  markProcessing(id: string): Promise<boolean>;
  claimForIssue(id: string, clinicId: string): Promise<boolean>;
  reopenFailed(id: string, clinicId: string): Promise<boolean>;
  resetRetry(id: string, clinicId: string): Promise<void>;
  recordProviderOutcome(input: {
    id: string;
    status: RefundStatus;
    providerRefundId?: string;
    failureCode?: string;
  }): Promise<RefundDTO | null>;
  recordWebhookOutcome(input: {
    providerRefundId: string;
    status: RefundStatus.SUCCEEDED | RefundStatus.FAILED;
    failureCode?: string;
  }): Promise<RefundDTO | null>;
}
