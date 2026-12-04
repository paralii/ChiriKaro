import type { NotificationPreferencesDTO } from "@application/dto/notification/notification-preferences.dto.ts";

export interface IUpdateNotificationPreferencesUseCase {
  execute(
    userId: string,
    patch: Partial<NotificationPreferencesDTO>,
  ): Promise<NotificationPreferencesDTO>;
}
