import type { NotificationPreferencesDTO } from "@application/dto/notification/notification-preferences.dto.ts";

export interface IGetNotificationPreferencesUseCase {
  execute(userId: string): Promise<NotificationPreferencesDTO>;
}
