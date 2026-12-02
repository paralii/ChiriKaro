import type { NotificationPreferencesDTO } from "@application/dto/notification/notification-preferences.dto.ts";
export interface INotificationPreferenceUseCase {
  get(userId: string): Promise<NotificationPreferencesDTO>;
  update(userId: string, patch: Partial<NotificationPreferencesDTO>): Promise<NotificationPreferencesDTO>;
}
