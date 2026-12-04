import type { NotificationPreferencesDTO } from "@application/dto/notification/notification-preferences.dto.ts";
export interface INotificationPreferenceRepository {
  get(userId: string): Promise<NotificationPreferencesDTO>;
  update(
    userId: string,
    patch: Partial<NotificationPreferencesDTO>,
  ): Promise<NotificationPreferencesDTO>;
}
