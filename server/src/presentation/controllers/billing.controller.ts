import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import { Role } from "@domain/value-objects/Role.ts";
import { SettlementStatus } from "@domain/enum/settlement-status.enum.ts";
import type {
  BillingScope,
  BillingFilters,
  SettlementFilters,
} from "@application/dto/billing/billing.dto.ts";
import type { IListBillingTransactionsUseCase } from "@application/interfaces/use-cases/billing/IListBillingTransactionsUseCase.ts";
import type { IGetBillingSummaryUseCase } from "@application/interfaces/use-cases/billing/IGetBillingSummaryUseCase.ts";
import type { ICreateSettlementUseCase } from "@application/interfaces/use-cases/billing/ICreateSettlementUseCase.ts";
import type { IListSettlementsUseCase } from "@application/interfaces/use-cases/billing/IListSettlementsUseCase.ts";
import type { IGetSettlementUseCase } from "@application/interfaces/use-cases/billing/IGetSettlementUseCase.ts";
import type { ITransitionSettlementUseCase } from "@application/interfaces/use-cases/billing/ITransitionSettlementUseCase.ts";
import type { IRequestRefundUseCase } from "@application/interfaces/use-cases/refund/IRequestRefundUseCase.ts";
import type { IListRefundsUseCase } from "@application/interfaces/use-cases/refund/IListRefundsUseCase.ts";
import type { IGetRefundUseCase } from "@application/interfaces/use-cases/refund/IGetRefundUseCase.ts";
import type { IReviewRefundUseCase } from "@application/interfaces/use-cases/refund/IReviewRefundUseCase.ts";
import type { IIssueRefundUseCase } from "@application/interfaces/use-cases/refund/IIssueRefundUseCase.ts";
import type { IRetryRefundUseCase } from "@application/interfaces/use-cases/refund/IRetryRefundUseCase.ts";
import type { IGetWalletBalanceUseCase } from "@application/interfaces/use-cases/wallet/IGetWalletBalanceUseCase.ts";
import type { IGetWalletLedgerUseCase } from "@application/interfaces/use-cases/wallet/IGetWalletLedgerUseCase.ts";
import { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import { RefundDestination } from "@domain/enum/refund-destination.enum.ts";
import type { IListClinicCancellationsUseCase } from "@application/interfaces/use-cases/clinic/IListClinicCancellationsUseCase.ts";
import type { IReviewClinicCancellationUseCase } from "@application/interfaces/use-cases/clinic/IReviewClinicCancellationUseCase.ts";
import type { ICreateWalletTopupOrderUseCase } from "@application/interfaces/use-cases/wallet-topup/ICreateWalletTopupOrderUseCase.ts";
import type { IVerifyWalletTopupUseCase } from "@application/interfaces/use-cases/wallet-topup/IVerifyWalletTopupUseCase.ts";
import type { IConfirmTestWalletTopupUseCase } from "@application/interfaces/use-cases/wallet-topup/IConfirmTestWalletTopupUseCase.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError, ForbiddenError } from "@shared/errors/index.ts";
const stringQuery = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;
const dateQuery = (value: unknown, endOfDay = false): Date | null => {
  const raw = stringQuery(value);
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime()))
    throw new BadRequestError(MESSAGES.request.dateFilterIsInvalid);
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(raw))
    date.setUTCHours(23, 59, 59, 999);
  return date;
};
const pageQuery = (value: unknown, fallback: number): number => {
  const raw = stringQuery(value);
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed))
    throw new BadRequestError(MESSAGES.request.paginationValuesMustBeIntegers);
  return parsed;
};
export class BillingController {
  constructor(
    private readonly listBillingTransactions: IListBillingTransactionsUseCase,
    private readonly getBillingSummary: IGetBillingSummaryUseCase,
    private readonly createSettlementUseCase: ICreateSettlementUseCase,
    private readonly listSettlementsUseCase: IListSettlementsUseCase,
    private readonly getSettlementUseCase: IGetSettlementUseCase,
    private readonly transitionSettlementUseCase: ITransitionSettlementUseCase,
    private readonly requestRefundUseCase?: IRequestRefundUseCase,
    private readonly listRefundsUseCase?: IListRefundsUseCase,
    private readonly getRefundUseCase?: IGetRefundUseCase,
    private readonly reviewRefundUseCase?: IReviewRefundUseCase,
    private readonly issueRefundUseCase?: IIssueRefundUseCase,
    private readonly retryRefundUseCase?: IRetryRefundUseCase,
    private readonly getWalletBalanceUseCase?: IGetWalletBalanceUseCase,
    private readonly getWalletLedgerUseCase?: IGetWalletLedgerUseCase,
    private readonly listClinicCancellations?: IListClinicCancellationsUseCase,
    private readonly reviewClinicCancellationUseCase?: IReviewClinicCancellationUseCase,
    private readonly createWalletTopupOrder?: ICreateWalletTopupOrderUseCase,
    private readonly verifyWalletTopupUseCase?: IVerifyWalletTopupUseCase,
    private readonly confirmTestWalletTopupUseCase?: IConfirmTestWalletTopupUseCase,
  ) {}

  createWalletTopup = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.createWalletTopupOrder)
        throw new Error("Wallet top-up service is unavailable");
      const amountMinor = (req.body as { amountMinor?: unknown }).amountMinor;
      if (typeof amountMinor !== "number")
        throw new BadRequestError("Top-up amount is required");
      ApiResponse.created(
        res,
        "Wallet top-up order created",
        await this.createWalletTopupOrder.execute({
          patientId: req.user!.sub,
          amountMinor,
          idempotencyKey: req.get("Idempotency-Key") ?? "",
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  verifyWalletTopup = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.verifyWalletTopupUseCase)
        throw new Error("Wallet top-up service is unavailable");
      ApiResponse.success(
        res,
        "Wallet top-up verified",
        await this.verifyWalletTopupUseCase.execute({
          topupId: String(req.params.topupId),
          patientId: req.user!.sub,
          orderId: req.body?.razorpay_order_id,
          paymentId: req.body?.razorpay_payment_id,
          signature: req.body?.razorpay_signature,
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  confirmTestWalletTopup = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.confirmTestWalletTopupUseCase)
        throw new Error("Wallet top-up service is unavailable");
      ApiResponse.success(
        res,
        "Test wallet top-up completed",
        await this.confirmTestWalletTopupUseCase.execute({
          topupId: String(req.params.topupId),
          patientId: req.user!.sub,
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  clinicCancellations = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.listClinicCancellations)
        throw new Error("Cancellation listing service is unavailable");
      if (!req.user!.clinicId)
        throw new ForbiddenError(MESSAGES.request.accountIsNotLinkedToAClinic);
      ApiResponse.success(
        res,
        "Pending cancellations retrieved",
        await this.listClinicCancellations.execute(req.user!.clinicId),
      );
    } catch (error) {
      next(error);
    }
  };

  reviewClinicCancellation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.reviewClinicCancellationUseCase)
        throw new Error("Cancellation review service is unavailable");
      if (!req.user!.clinicId)
        throw new ForbiddenError(MESSAGES.request.accountIsNotLinkedToAClinic);
      const body = req.body as { status?: unknown; reason?: unknown };
      if (body.status !== "APPROVED" && body.status !== "REJECTED")
        throw new BadRequestError(
          "Cancellation status must be APPROVED or REJECTED",
        );
      if (body.reason !== undefined && typeof body.reason !== "string")
        throw new BadRequestError("Review reason must be text");
      ApiResponse.success(
        res,
        "Cancellation review recorded",
        await this.reviewClinicCancellationUseCase.execute({
          appointmentId: String(req.params.appointmentId),
          clinicId: req.user!.clinicId,
          actorId: req.user!.sub,
          status: body.status,
          ...(typeof body.reason === "string" ? { reason: body.reason } : {}),
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  walletBalance = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.getWalletBalanceUseCase)
        throw new Error("Wallet service is unavailable");
      const ownerId =
        req.user!.role === Role.PATIENT
          ? req.user!.sub
          : req.user!.role === Role.CLINIC_ADMIN
            ? req.user!.clinicId
            : stringQuery(req.query.ownerId);
      const ownerType =
        req.user!.role === Role.CLINIC_ADMIN
          ? "CLINIC"
          : req.user!.role === Role.SUPER_ADMIN
            ? stringQuery(req.query.ownerType)
            : "PATIENT";
      if (!ownerId || (ownerType !== "PATIENT" && ownerType !== "CLINIC"))
        throw new BadRequestError("Wallet owner and owner type are required");
      ApiResponse.success(
        res,
        "Wallet balance retrieved",
        await this.getWalletBalanceUseCase.execute(ownerId, ownerType),
      );
    } catch (error) {
      next(error);
    }
  };

  walletLedger = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.getWalletLedgerUseCase)
        throw new Error("Wallet service is unavailable");
      const ownerId =
        req.user!.role === Role.PATIENT
          ? req.user!.sub
          : req.user!.role === Role.CLINIC_ADMIN
            ? req.user!.clinicId
            : stringQuery(req.query.ownerId);
      const ownerType =
        req.user!.role === Role.CLINIC_ADMIN
          ? "CLINIC"
          : req.user!.role === Role.SUPER_ADMIN
            ? stringQuery(req.query.ownerType)
            : "PATIENT";
      if (!ownerId || (ownerType !== "PATIENT" && ownerType !== "CLINIC"))
        throw new BadRequestError("Wallet owner and owner type are required");
      const result = await this.getWalletLedgerUseCase.execute({
        ownerId,
        ownerType,
        page: pageQuery(req.query.page, 1),
        limit: pageQuery(req.query.limit, 20),
      });
      ApiResponse.paginated(res, "Wallet ledger retrieved", result.items, {
        page: result.page,
        limit: result.limit,
        totalItems: result.totalItems,
        totalPages: result.totalPages,
      });
    } catch (error) {
      next(error);
    }
  };

  requestRefund = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.requestRefundUseCase)
        throw new Error("Refund service is unavailable");
      const body = req.body as {
        reason?: unknown;
        idempotencyKey?: unknown;
        destination?: unknown;
      };
      if (
        typeof body.reason !== "string" ||
        typeof body.idempotencyKey !== "string"
      )
        throw new BadRequestError(
          "Refund reason and idempotency key are required",
        );
      const destination =
        body.destination ?? RefundDestination.ORIGINAL_PAYMENT_METHOD;
      if (
        !Object.values(RefundDestination).includes(
          destination as RefundDestination,
        )
      )
        throw new BadRequestError("Refund destination is invalid");
      ApiResponse.created(
        res,
        "Refund request submitted for review",
        await this.requestRefundUseCase.execute({
          appointmentId: String(req.params.appointmentId),
          patientId: req.user!.sub,
          reason: body.reason,
          idempotencyKey: body.idempotencyKey,
          destination: destination as RefundDestination,
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  refunds = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.listRefundsUseCase)
        throw new Error("Refund service is unavailable");
      const status = stringQuery(req.query.status);
      if (
        status &&
        !Object.values(RefundStatus).includes(status as RefundStatus)
      )
        throw new BadRequestError("Refund status is invalid");
      const page = pageQuery(req.query.page, 1),
        limit = pageQuery(req.query.limit, 20);
      const result = await this.listRefundsUseCase.execute({
        page,
        limit,
        status: status as RefundStatus | null,
        patientId: req.user!.role === Role.PATIENT ? req.user!.sub : null,
        clinicId:
          req.user!.role === Role.CLINIC_ADMIN
            ? (req.user!.clinicId ?? null)
            : null,
      });
      ApiResponse.paginated(res, "Refunds retrieved", result.items, {
        page: result.page,
        limit: result.limit,
        totalItems: result.totalItems,
        totalPages: result.totalPages,
      });
    } catch (error) {
      next(error);
    }
  };

  refund = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.getRefundUseCase)
        throw new Error("Refund service is unavailable");
      const id = req.params.refundId;
      if (typeof id !== "string")
        throw new BadRequestError("Refund ID is required");
      ApiResponse.success(
        res,
        "Refund retrieved",
        await this.getRefundUseCase.execute(id, {
          ...(req.user!.role === Role.PATIENT
            ? { patientId: req.user!.sub }
            : {}),
          ...(req.user!.role === Role.CLINIC_ADMIN && req.user!.clinicId
            ? { clinicId: req.user!.clinicId }
            : {}),
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  reviewRefund = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.reviewRefundUseCase)
        throw new Error("Refund service is unavailable");
      const status = (req.body as { status?: unknown }).status;
      if (status !== RefundStatus.APPROVED && status !== RefundStatus.REJECTED)
        throw new BadRequestError("Refund status must be APPROVED or REJECTED");
      if (!req.user!.clinicId)
        throw new ForbiddenError(MESSAGES.request.accountIsNotLinkedToAClinic);
      ApiResponse.success(
        res,
        "Refund review recorded",
        await this.reviewRefundUseCase.execute({
          id: String(req.params.refundId),
          actorId: req.user!.sub,
          clinicId: req.user!.clinicId,
          status,
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  issueRefund = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.issueRefundUseCase)
        throw new Error("Refund service is unavailable");
      if (!req.user!.clinicId)
        throw new ForbiddenError(MESSAGES.request.accountIsNotLinkedToAClinic);
      ApiResponse.success(
        res,
        "Refund processing status retrieved",
        await this.issueRefundUseCase.execute(
          String(req.params.refundId),
          req.user!.clinicId,
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  retryRefund = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.retryRefundUseCase)
        throw new Error("Refund service is unavailable");
      if (!req.user!.clinicId)
        throw new ForbiddenError(MESSAGES.request.accountIsNotLinkedToAClinic);
      ApiResponse.success(
        res,
        "Refund retry submitted",
        await this.retryRefundUseCase.execute(
          String(req.params.refundId),
          req.user!.clinicId,
        ),
      );
    } catch (error) {
      next(error);
    }
  };
  transactions = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const scope = this.scope(
        req.user!.role,
        req.user!.clinicId ?? null,
        req.user!.sub,
      );
      const status = stringQuery(req.query.status);
      if (
        status &&
        !["PENDING", "SUCCEEDED", "FAILED", "CANCELLED", "REFUNDED"].includes(
          status,
        )
      )
        throw new BadRequestError(MESSAGES.request.paymentStatusIsInvalid);
      const filters: BillingFilters = {
        page: pageQuery(req.query.page, 1),
        limit: pageQuery(req.query.limit, 20),
        from: dateQuery(req.query.from),
        to: dateQuery(req.query.to, true),
        status,
        appointmentId: stringQuery(req.query.appointmentId),
      };
      const result = await this.listBillingTransactions.execute(scope, filters);
      ApiResponse.paginated(
        res,
        MESSAGES.response.transactionsRetrieved,
        result.items,
        {
          page: result.page,
          limit: result.limit,
          totalItems: result.totalItems,
          totalPages: result.totalPages,
        },
      );
    } catch (error) {
      next(error);
    }
  };
  summary = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const scope = this.scope(
        req.user!.role,
        req.user!.clinicId ?? null,
        req.user!.sub,
      );
      if (scope.role === "DOCTOR")
        throw new ForbiddenError(
          MESSAGES.request.billingSummariesAreNotAvailableForDoctors,
        );
      ApiResponse.success(
        res,
        MESSAGES.response.billingSummaryRetrieved,
        await this.getBillingSummary.execute(
          scope,
          dateQuery(req.query.from),
          dateQuery(req.query.to, true),
        ),
      );
    } catch (error) {
      next(error);
    }
  };
  settlements = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const clinicScoped = req.user!.role === Role.CLINIC_ADMIN;
      const status = stringQuery(req.query.status);
      if (
        status &&
        !Object.values(SettlementStatus).includes(status as SettlementStatus)
      )
        throw new BadRequestError(MESSAGES.request.settlementStatusIsInvalid);
      const filters: SettlementFilters = {
        page: pageQuery(req.query.page, 1),
        limit: pageQuery(req.query.limit, 20),
        from: dateQuery(req.query.from),
        to: dateQuery(req.query.to, true),
        status: status as SettlementStatus | null,
        clinicId: clinicScoped
          ? (req.user!.clinicId ?? null)
          : stringQuery(req.query.clinicId),
      };
      const result = await this.listSettlementsUseCase.execute(filters);
      ApiResponse.paginated(
        res,
        MESSAGES.response.settlementsRetrieved,
        result.items,
        {
          page: result.page,
          limit: result.limit,
          totalItems: result.totalItems,
          totalPages: result.totalPages,
        },
      );
    } catch (error) {
      next(error);
    }
  };
  settlement = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const clinicId =
        req.user!.role === Role.CLINIC_ADMIN ? req.user!.clinicId : undefined;
      const id = req.params.settlementId;
      if (typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.settlementIDIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.settlementRetrieved,
        await this.getSettlementUseCase.execute(id, clinicId ?? undefined),
      );
    } catch (error) {
      next(error);
    }
  };
  createSettlement = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body = req.body as {
        clinicId?: unknown;
        paymentIds?: unknown;
        administrativeNote?: unknown;
      };
      if (
        typeof body.clinicId !== "string" ||
        !Array.isArray(body.paymentIds) ||
        body.paymentIds.some((id) => typeof id !== "string") ||
        (body.administrativeNote != null &&
          typeof body.administrativeNote !== "string")
      )
        throw new BadRequestError(MESSAGES.request.settlementPayloadIsInvalid);
      const note =
        typeof body.administrativeNote === "string"
          ? body.administrativeNote.trim() || null
          : null;
      if (note && note.length > 2000)
        throw new BadRequestError(MESSAGES.request.administrativeNoteIsTooLong);
      ApiResponse.created(
        res,
        MESSAGES.response.settlementCreated,
        await this.createSettlementUseCase.execute({
          clinicId: body.clinicId,
          paymentIds: body.paymentIds as string[],
          createdBy: req.user!.sub,
          note,
        }),
      );
    } catch (error) {
      next(error);
    }
  };
  updateSettlement = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body = req.body as {
        status?: unknown;
        externalPayoutReference?: unknown;
        failureReason?: unknown;
      };
      if (
        body.status !== SettlementStatus.COMPLETED &&
        body.status !== SettlementStatus.FAILED
      )
        throw new BadRequestError(
          MESSAGES.request.statusMustBeCOMPLETEDOrFAILED,
        );
      if (
        (body.externalPayoutReference != null &&
          typeof body.externalPayoutReference !== "string") ||
        (body.failureReason != null && typeof body.failureReason !== "string")
      )
        throw new BadRequestError(MESSAGES.request.settlementUpdateIsInvalid);
      const ref =
        typeof body.externalPayoutReference === "string"
          ? body.externalPayoutReference.trim() || null
          : null;
      const reason =
        typeof body.failureReason === "string"
          ? body.failureReason.trim() || null
          : null;
      if (body.status === SettlementStatus.FAILED && !reason)
        throw new BadRequestError(MESSAGES.request.aFailureReasonIsRequired);
      if (body.status === SettlementStatus.COMPLETED && reason)
        throw new BadRequestError(
          MESSAGES.request.failureReasonIsOnlyValidForAFailedSettlement,
        );
      if ((ref?.length ?? 0) > 200 || (reason?.length ?? 0) > 1000)
        throw new BadRequestError(
          MESSAGES.request.settlementReferenceOrFailureReasonIsTooLong,
        );
      const id = req.params.settlementId;
      if (typeof id !== "string")
        throw new BadRequestError(MESSAGES.request.settlementIDIsRequired);
      ApiResponse.success(
        res,
        MESSAGES.response.settlementUpdated,
        await this.transitionSettlementUseCase.execute({
          id,
          actorId: req.user!.sub,
          status: body.status,
          externalPayoutReference: ref,
          failureReason: reason,
        }),
      );
    } catch (error) {
      next(error);
    }
  };
  private scope(
    role: Role,
    clinicId: string | null,
    userId: string,
  ): BillingScope {
    if (role === Role.SUPER_ADMIN) return { role: "SUPER_ADMIN" };
    if (!clinicId)
      throw new ForbiddenError(MESSAGES.request.accountIsNotLinkedToAClinic);
    if (role === Role.CLINIC_ADMIN) return { role: "CLINIC_ADMIN", clinicId };
    if (role === Role.DOCTOR)
      return { role: "DOCTOR", clinicId, doctorUserId: userId };
    throw new ForbiddenError(
      MESSAGES.request.billingAccessIsNotAvailableForThisRole,
    );
  }
}
