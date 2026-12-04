import type { NextFunction, Request, Response } from "express";
import type { INotificationUseCase } from "@application/interfaces/use-cases/INotificationUseCase.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { BadRequestError } from "@shared/errors/index.ts";
import type { IGetNotificationPreferencesUseCase } from "@application/interfaces/use-cases/IGetNotificationPreferencesUseCase.ts";
import type { IUpdateNotificationPreferencesUseCase } from "@application/interfaces/use-cases/IUpdateNotificationPreferencesUseCase.ts";

const integer = (value: unknown, fallback: number) => {
  if (value === undefined) return fallback;
  const result = Number(value);
  if (!Number.isInteger(result))
    throw new BadRequestError("Pagination values must be integers");
  return result;
};

export class NotificationController {
  constructor(
    private readonly useCase: INotificationUseCase,
    private readonly getPreferencesUseCase?: IGetNotificationPreferencesUseCase,
    private readonly updatePreferencesUseCase?: IUpdateNotificationPreferencesUseCase,
  ) {}
  getPreferences = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!this.getPreferencesUseCase)
        throw new Error("Notification preferences are unavailable");
      ApiResponse.success(
        res,
        "Notification preferences retrieved",
        await this.getPreferencesUseCase.execute(req.user!.sub),
      );
    } catch (error) {
      next(error);
    }
  };
  updatePreferences = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (!this.updatePreferencesUseCase)
        throw new Error("Notification preferences are unavailable");
      ApiResponse.success(
        res,
        "Notification preferences updated",
        await this.updatePreferencesUseCase.execute(
          req.user!.sub,
          req.body as Record<string, boolean>,
        ),
      );
    } catch (error) {
      next(error);
    }
  };
  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.useCase.list(
        req.user!.sub,
        integer(req.query.page, 1),
        integer(req.query.limit, 20),
      );
      ApiResponse.paginated(res, "Notifications retrieved", result.items, {
        page: result.page,
        limit: result.limit,
        totalItems: result.totalItems,
        totalPages: result.totalPages,
      });
    } catch (error) {
      next(error);
    }
  };
  unreadCount = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(res, "Unread notification count retrieved", {
        count: await this.useCase.unreadCount(req.user!.sub),
      });
    } catch (error) {
      next(error);
    }
  };
  markRead = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (typeof req.params.notificationId !== "string")
        throw new BadRequestError("Notification ID is required");
      ApiResponse.success(
        res,
        "Notification marked as read",
        await this.useCase.markRead(req.user!.sub, req.params.notificationId),
      );
    } catch (error) {
      next(error);
    }
  };
  markAllRead = async (req: Request, res: Response, next: NextFunction) => {
    try {
      ApiResponse.success(res, "Notifications marked as read", {
        updated: await this.useCase.markAllRead(req.user!.sub),
      });
    } catch (error) {
      next(error);
    }
  };
}
