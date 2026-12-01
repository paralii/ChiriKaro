import type { NextFunction, Request, Response } from "express";
import { MESSAGES } from "@shared/constants/messages.constants.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import type { IGetRoleDashboardUseCase } from "@application/interfaces/use-cases/dashboard/IGetRoleDashboardUseCase.ts";

export class RoleDashboardController {
  constructor(
    private readonly _getRoleDashboardUseCase: IGetRoleDashboardUseCase,
  ) {}

  getDashboard = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const dashboard = await this._getRoleDashboardUseCase.execute(
        req.user!.sub,
      );
      ApiResponse.success(res, MESSAGES.response.dashboardRetrieved, dashboard);
    } catch (error) {
      next(error);
    }
  };
}
