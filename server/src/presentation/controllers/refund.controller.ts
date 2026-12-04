import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import { Role } from "@domain/value-objects/Role.ts";

import type { IRequestRefundUseCase } from "@application/interfaces/use-cases/refund/IRequestRefundUseCase.ts";
import type { IListRefundsUseCase } from "@application/interfaces/use-cases/refund/IListRefundsUseCase.ts";
import type { IGetRefundUseCase } from "@application/interfaces/use-cases/refund/IGetRefundUseCase.ts";
import type { IReviewRefundUseCase } from "@application/interfaces/use-cases/refund/IReviewRefundUseCase.ts";
import type { IIssueRefundUseCase } from "@application/interfaces/use-cases/refund/IIssueRefundUseCase.ts";
import type { IRetryRefundUseCase } from "@application/interfaces/use-cases/refund/IRetryRefundUseCase.ts";
import { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import { RefundDestination } from "@domain/enum/refund-destination.enum.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError, ForbiddenError } from "@shared/errors/index.ts";
const stringQuery = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;
const pageQuery = (value: unknown, fallback: number): number => {
  const raw = stringQuery(value);
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed))
    throw new BadRequestError(MESSAGES.request.paginationValuesMustBeIntegers);
  return parsed;
};
export class RefundController {
  constructor(
    private readonly requestRefundUseCase: IRequestRefundUseCase,
    private readonly listRefundsUseCase: IListRefundsUseCase,
    private readonly getRefundUseCase: IGetRefundUseCase,
    private readonly reviewRefundUseCase: IReviewRefundUseCase,
    private readonly issueRefundUseCase: IIssueRefundUseCase,
    private readonly retryRefundUseCase: IRetryRefundUseCase,
  ) {}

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
}
