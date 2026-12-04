import type { NotificationPageDTO } from "@application/dto/notification/notification.dto.ts";

export interface IListNotificationsUseCase {
  execute(
    userId: string,
    page: number,
    limit: number,
  ): Promise<NotificationPageDTO>;
}
