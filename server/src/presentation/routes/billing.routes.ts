import { Router } from "express";
import type { RequestHandler } from "express";
import type { BillingController } from "@presentation/controllers/billing.controller.ts";
import { Role } from "@domain/value-objects/Role.ts";
export function BillingRouter(controller: BillingController, middleware: { authenticate: RequestHandler; authorize: (...roles: Role[]) => RequestHandler }): Router {
  const router = Router();
  router.post("/patient/appointments/:appointmentId/refunds", middleware.authenticate, middleware.authorize(Role.PATIENT), controller.requestRefund);
  router.get("/patient/refunds", middleware.authenticate, middleware.authorize(Role.PATIENT), controller.refunds);
  router.get("/patient/refunds/:refundId", middleware.authenticate, middleware.authorize(Role.PATIENT), controller.refund);
  router.get("/clinic/refunds", middleware.authenticate, middleware.authorize(Role.CLINIC_ADMIN), controller.refunds);
  router.get("/clinic/refunds/:refundId", middleware.authenticate, middleware.authorize(Role.CLINIC_ADMIN), controller.refund);
  router.patch("/clinic/refunds/:refundId/review", middleware.authenticate, middleware.authorize(Role.CLINIC_ADMIN), controller.reviewRefund);
  router.post("/clinic/refunds/:refundId/issue", middleware.authenticate, middleware.authorize(Role.CLINIC_ADMIN), controller.issueRefund);
  router.get("/super-admin/refunds", middleware.authenticate, middleware.authorize(Role.SUPER_ADMIN), controller.refunds);
  router.get("/super-admin/refunds/:refundId", middleware.authenticate, middleware.authorize(Role.SUPER_ADMIN), controller.refund);
  router.get("/super-admin/billing/transactions", middleware.authenticate, middleware.authorize(Role.SUPER_ADMIN), controller.transactions);
  router.get("/clinic/billing/transactions", middleware.authenticate, middleware.authorize(Role.CLINIC_ADMIN), controller.transactions);
  router.get("/doctor/billing/transactions", middleware.authenticate, middleware.authorize(Role.DOCTOR), controller.transactions);
  router.get("/super-admin/billing/summary", middleware.authenticate, middleware.authorize(Role.SUPER_ADMIN), controller.summary);
  router.get("/clinic/billing/summary", middleware.authenticate, middleware.authorize(Role.CLINIC_ADMIN), controller.summary);
  router.get("/super-admin/settlements", middleware.authenticate, middleware.authorize(Role.SUPER_ADMIN), controller.settlements);
  router.post("/super-admin/settlements", middleware.authenticate, middleware.authorize(Role.SUPER_ADMIN), controller.createSettlement);
  router.get("/super-admin/settlements/:settlementId", middleware.authenticate, middleware.authorize(Role.SUPER_ADMIN), controller.settlement);
  router.patch("/super-admin/settlements/:settlementId", middleware.authenticate, middleware.authorize(Role.SUPER_ADMIN), controller.updateSettlement);
  router.get("/clinic/settlements", middleware.authenticate, middleware.authorize(Role.CLINIC_ADMIN), controller.settlements);
  router.get("/clinic/settlements/:settlementId", middleware.authenticate, middleware.authorize(Role.CLINIC_ADMIN), controller.settlement);
  return router;
}
