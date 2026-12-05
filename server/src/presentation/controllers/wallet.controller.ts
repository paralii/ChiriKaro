import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { NextFunction, Request, Response } from "express";
import { Role } from "@domain/value-objects/Role.ts";

import type { IGetWalletBalanceUseCase } from "@application/interfaces/use-cases/wallet/IGetWalletBalanceUseCase.ts";
import type { IGetWalletLedgerUseCase } from "@application/interfaces/use-cases/wallet/IGetWalletLedgerUseCase.ts";
import type { ICreateWalletTopupOrderUseCase } from "@application/interfaces/use-cases/wallet-topup/ICreateWalletTopupOrderUseCase.ts";
import type { IVerifyWalletTopupUseCase } from "@application/interfaces/use-cases/wallet-topup/IVerifyWalletTopupUseCase.ts";
import type { IConfirmTestWalletTopupUseCase } from "@application/interfaces/use-cases/wallet-topup/IConfirmTestWalletTopupUseCase.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError } from "@shared/errors/index.ts";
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
export class WalletController {
  constructor(
    private readonly createWalletTopupOrder: ICreateWalletTopupOrderUseCase,
    private readonly verifyWalletTopupUseCase: IVerifyWalletTopupUseCase,
    private readonly confirmTestWalletTopupUseCase: IConfirmTestWalletTopupUseCase,
    private readonly getWalletBalanceUseCase: IGetWalletBalanceUseCase,
    private readonly getWalletLedgerUseCase: IGetWalletLedgerUseCase,
    private readonly listWalletsUseCase: IGetWalletBalanceUseCase,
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

  wallets = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (req.user!.role !== Role.SUPER_ADMIN) throw new BadRequestError("Wallet directory is restricted to super admins");
      const ownerType = stringQuery(req.query.ownerType);
      if (ownerType && ownerType !== "PATIENT" && ownerType !== "CLINIC") throw new BadRequestError("Wallet owner type is invalid");
      const page = pageQuery(req.query.page, 1);
      const limit = pageQuery(req.query.limit, 20);
      if (page < 1 || limit < 1 || limit > 100) throw new BadRequestError("Page must be positive and limit must be between 1 and 100");
      const result = await this.listWalletsUseCase.list({ page, limit, ownerType: ownerType as "PATIENT" | "CLINIC" | null });
      ApiResponse.paginated(res, "Wallets retrieved", result.items, { page: result.page, limit: result.limit, totalItems: result.totalItems, totalPages: result.totalPages });
    } catch (error) { next(error); }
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
}
