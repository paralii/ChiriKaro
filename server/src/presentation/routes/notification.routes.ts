import { Router } from "express";
import type { RequestHandler } from "express";
import type { NotificationController } from "@presentation/controllers/notification.controller.ts";
export function NotificationRouter(
  controller: NotificationController,
  authenticate: RequestHandler,
): Router {
  const router = Router();
  router.get("/notifications", authenticate, controller.list);
  router.get(
    "/notifications/unread-count",
    authenticate,
    controller.unreadCount,
  );
  router.patch("/notifications/read-all", authenticate, controller.markAllRead);
  router.patch(
    "/notifications/:notificationId/read",
    authenticate,
    controller.markRead,
  );
  router.get(
    "/settings/notification-preferences",
    authenticate,
    controller.getPreferences,
  );
  router.patch(
    "/settings/notification-preferences",
    authenticate,
    controller.updatePreferences,
  );
  return router;
}
