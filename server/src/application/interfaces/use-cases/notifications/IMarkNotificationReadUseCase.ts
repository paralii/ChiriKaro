import type { NotificationDTO } from "@application/dto/notification/notification.dto.ts";

export interface IMarkNotificationReadUseCase {
  execute(userId: string, notificationId: string): Promise<NotificationDTO>;
}
