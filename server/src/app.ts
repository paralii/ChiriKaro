import express from "express";
import { MESSAGES } from "@shared/constants/messages.constants.ts";
import type { Application } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { authRouter } from "@container/auth.container.ts";
import { superAdminRouter } from "@container/super-admin.container.ts";
import { clinicRouter } from "@container/clinic.container.ts";
import { doctorRouter } from "@container/doctor.container.ts";
import { invitationRouter } from "@container/invitation.container.ts";
import { roleDashboardRouter } from "@container/role-dashboard.container.ts";
import { publicDirectoryRouter } from "@container/public-directory.container.ts";
import { patientAppointmentsRouter } from "@container/patient-appointments.container.ts";
import { patientAppointmentPaymentsRouter } from "@container/patient-appointment-payments.container.ts";
import { patientDoctorRecommendationsRouter } from "@container/patient-doctor-recommendations.container.ts";
import { patientBookingCheckoutRouter } from "@container/patient-booking-checkout.container.ts";
import {
  clinicClinicalRecordsRouter,
  doctorClinicalRecordsRouter,
  patientClinicalRecordsRouter,
} from "@container/clinical-records.container.ts";
import { clinicQueueRouter } from "@container/clinic-queue.container.ts";
import { patientQueueRouter } from "@container/patient-queue.container.ts";
import { analyticsRouter } from "@container/analytics.container.ts";
import { billingRouter } from "@container/billing.container.ts";
import {
  consultationRouter,
  patientPrescriptionRouter,
} from "@container/consultation.container.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { API_ROUTES } from "@presentation/config/apiRoutes.ts";
import { errorMiddleware } from "@presentation/middleware/error.middleware.ts";

export class App {
  public readonly instance: Application;

  constructor() {
    this.instance = express();

    this.initializeGlobalMiddlewares();
    this.initializeHealthCheck();
    this.initializeRoutes();
    this.registerErrorHandlers();
  }

  private initializeGlobalMiddlewares(): void {
    this.instance.use(
      cors({
        origin: process.env.CLIENT_URL,
        credentials: true,
      }),
    );

    this.instance.use(
      express.json({
        limit: "10mb",
        verify: (req, _res, buffer) => {
          if ((req.url ?? "").includes("/payments/razorpay/webhook")) {
            (req as typeof req & { rawBody?: Buffer }).rawBody =
              Buffer.from(buffer);
          }
        },
      }),
    );

    this.instance.use(
      express.urlencoded({
        extended: true,
        limit: "10mb",
      }),
    );

    this.instance.use(cookieParser());
  }

  private initializeHealthCheck(): void {
    this.instance.get("/health", (_req, res) => {
      ApiResponse.success(res, MESSAGES.response.serverHealthy, {
        timestamp: new Date().toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
        }),
      });
    });
  }

  private initializeRoutes(): void {
    this.instance.use(API_ROUTES.AUTH.BASE, authRouter);
    this.instance.use(API_ROUTES.SEARCH.BASE, publicDirectoryRouter);
    this.instance.use(API_ROUTES.PATIENT.BASE, patientAppointmentsRouter);
    this.instance.use(
      API_ROUTES.PATIENT.BASE,
      patientAppointmentPaymentsRouter,
    );
    this.instance.use(API_ROUTES.PATIENT.BASE, patientBookingCheckoutRouter);
    this.instance.use(
      API_ROUTES.PATIENT.BASE,
      patientDoctorRecommendationsRouter,
    );
    this.instance.use(API_ROUTES.PATIENT.BASE, patientClinicalRecordsRouter);
    this.instance.use(API_ROUTES.DOCTOR.BASE, doctorClinicalRecordsRouter);
    this.instance.use(API_ROUTES.CLINIC.BASE, clinicClinicalRecordsRouter);
    this.instance.use(API_ROUTES.PATIENT.BASE, patientQueueRouter);
    this.instance.use(API_ROUTES.PATIENT.BASE, patientPrescriptionRouter);
    this.instance.use(API_ROUTES.SUPER_ADMIN.BASE, superAdminRouter);
    this.instance.use(API_ROUTES.CLINIC.BASE, clinicRouter);
    this.instance.use(API_ROUTES.CLINIC.BASE, clinicQueueRouter);
    this.instance.use(API_ROUTES.DOCTOR.BASE, doctorRouter);
    this.instance.use(API_ROUTES.DOCTOR.BASE, consultationRouter);
    // The router also serves authenticated clinic invitation endpoints.
    this.instance.use(API_ROUTES.CLINIC.BASE, invitationRouter);
    // Public token validation and acceptance use /api/invitation/*.
    this.instance.use(API_ROUTES.INVITATION.BASE, invitationRouter);
    this.instance.use("/api", roleDashboardRouter);
    this.instance.use("/api", analyticsRouter);
    this.instance.use("/api", billingRouter);
  }

  public registerErrorHandlers(): void {
    this.instance.use(errorMiddleware);

    this.instance.use((_req, res) => {
      ApiResponse.failed(res, MESSAGES.response.routeNotFound);
    });
  }
}

export const app = new App();
