import type { NotificationType } from "@domain/enum/notification-type.enum.ts";

export interface NotificationDTO {
  notificationId: string;
  type: NotificationType;
  title: string;
  message: string;
  targetPath: string | null;
  readAt: string | null;
  createdAt: string;
}
export interface NotificationPageDTO {
  items: NotificationDTO[];
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}
