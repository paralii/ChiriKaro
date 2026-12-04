import { AuthMiddleware } from "@presentation/middleware/auth.middleware.ts";
import { TokenService } from "@infrastructure/services/jwt/jwt.token.service.ts";
import { MongoUserRepository } from "@infrastructure/repositories/user.repository.ts";
import { ClinicRepository } from "@infrastructure/repositories/clinic.repository.ts";
import { NotificationRepository } from "@infrastructure/repositories/notification.repository.ts";
import { CreateNotificationUseCase } from "@application/use-cases/notifications/create-notification.use-case.ts";
import { ListNotificationsUseCase } from "@application/use-cases/notifications/list-notifications.use-case.ts";
import { GetUnreadNotificationCountUseCase } from "@application/use-cases/notifications/get-unread-notification-count.use-case.ts";
import { MarkNotificationReadUseCase } from "@application/use-cases/notifications/mark-notification-read.use-case.ts";
import { MarkAllNotificationsReadUseCase } from "@application/use-cases/notifications/mark-all-notifications-read.use-case.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import type { IListNotificationsUseCase } from "@application/interfaces/use-cases/notifications/IListNotificationsUseCase.ts";
import type { IGetUnreadNotificationCountUseCase } from "@application/interfaces/use-cases/notifications/IGetUnreadNotificationCountUseCase.ts";
import type { IMarkNotificationReadUseCase } from "@application/interfaces/use-cases/notifications/IMarkNotificationReadUseCase.ts";
import type { IMarkAllNotificationsReadUseCase } from "@application/interfaces/use-cases/notifications/IMarkAllNotificationsReadUseCase.ts";
import { NotificationController } from "@presentation/controllers/notification.controller.ts";
import { NotificationRouter } from "@presentation/routes/notification.routes.ts";
import { NotificationPreferenceRepository } from "@infrastructure/repositories/notification-preference.repository.ts";
import { GetNotificationPreferencesUseCase } from "@application/use-cases/notifications/get-notification-preferences.use-case.ts";
import { UpdateNotificationPreferencesUseCase } from "@application/use-cases/notifications/update-notification-preferences.use-case.ts";
import type { IGetNotificationPreferencesUseCase } from "@application/interfaces/use-cases/IGetNotificationPreferencesUseCase.ts";
import type { IUpdateNotificationPreferencesUseCase } from "@application/interfaces/use-cases/IUpdateNotificationPreferencesUseCase.ts";

const notificationRepository = new NotificationRepository();
export const notificationUseCase: ICreateNotificationUseCase =
  new CreateNotificationUseCase(notificationRepository);
const listNotifications: IListNotificationsUseCase =
  new ListNotificationsUseCase(notificationRepository);
const getUnreadNotificationCount: IGetUnreadNotificationCountUseCase =
  new GetUnreadNotificationCountUseCase(notificationRepository);
const markNotificationRead: IMarkNotificationReadUseCase =
  new MarkNotificationReadUseCase(notificationRepository);
const markAllNotificationsRead: IMarkAllNotificationsReadUseCase =
  new MarkAllNotificationsReadUseCase(notificationRepository);
const notificationPreferenceRepository = new NotificationPreferenceRepository();
const getNotificationPreferencesUseCase: IGetNotificationPreferencesUseCase =
  new GetNotificationPreferencesUseCase(notificationPreferenceRepository);
const updateNotificationPreferencesUseCase: IUpdateNotificationPreferencesUseCase =
  new UpdateNotificationPreferencesUseCase(notificationPreferenceRepository);
const auth = new AuthMiddleware({
  tokenService: new TokenService(),
  userRepository: new MongoUserRepository(),
  clinicRepository: new ClinicRepository(),
});
export const notificationRouter = NotificationRouter(
  new NotificationController(
    listNotifications,
    getUnreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    getNotificationPreferencesUseCase,
    updateNotificationPreferencesUseCase,
  ),
  auth.authenticate,
);
