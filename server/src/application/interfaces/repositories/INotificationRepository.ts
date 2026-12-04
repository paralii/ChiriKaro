import type {
  NotificationDTO,
  NotificationPageDTO,
} from "@application/dto/notification/notification.dto.ts";
import type { NotificationType } from "@domain/enum/notification-type.enum.ts";

export interface INotificationRepository {
  create(input: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    targetPath?: string | null;
    eventKey: string;
  }): Promise<void>;
  list(
    userId: string,
    page: number,
    limit: number,
  ): Promise<NotificationPageDTO>;
  unreadCount(userId: string): Promise<number>;
  markRead(
    userId: string,
    notificationId: string,
  ): Promise<NotificationDTO | null>;
  markAllRead(userId: string): Promise<number>;
}
