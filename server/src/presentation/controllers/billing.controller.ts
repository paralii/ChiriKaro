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
  ) {}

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
