import { AuthMiddleware } from "@presentation/middleware/auth.middleware.ts";
import { TokenService } from "@infrastructure/services/jwt/jwt.token.service.ts";
import { MongoUserRepository } from "@infrastructure/repositories/user.repository.ts";
import { ClinicRepository } from "@infrastructure/repositories/clinic.repository.ts";
import { NotificationRepository } from "@infrastructure/repositories/notification.repository.ts";
import { NotificationUseCase } from "@application/use-cases/notifications/notification.use-case.ts";
import { NotificationController } from "@presentation/controllers/notification.controller.ts";
import { NotificationRouter } from "@presentation/routes/notification.routes.ts";
import { NotificationPreferenceRepository } from "@infrastructure/repositories/notification-preference.repository.ts";
import { GetNotificationPreferencesUseCase } from "@application/use-cases/notifications/get-notification-preferences.use-case.ts";
import { UpdateNotificationPreferencesUseCase } from "@application/use-cases/notifications/update-notification-preferences.use-case.ts";
import type { IGetNotificationPreferencesUseCase } from "@application/interfaces/use-cases/IGetNotificationPreferencesUseCase.ts";
import type { IUpdateNotificationPreferencesUseCase } from "@application/interfaces/use-cases/IUpdateNotificationPreferencesUseCase.ts";

export const notificationUseCase = new NotificationUseCase(
  new NotificationRepository(),
);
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
    notificationUseCase,
    getNotificationPreferencesUseCase,
    updateNotificationPreferencesUseCase,
  ),
  auth.authenticate,
);
