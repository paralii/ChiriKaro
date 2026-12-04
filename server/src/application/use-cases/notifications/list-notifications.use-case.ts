import type { INotificationRepository } from "@application/interfaces/repositories/INotificationRepository.ts";
import type { IListNotificationsUseCase } from "@application/interfaces/use-cases/notifications/IListNotificationsUseCase.ts";
import type { NotificationPageDTO } from "@application/dto/notification/notification.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";
import { assertNotificationIdentity } from "@application/use-cases/notifications/notification-use-case.helpers.ts";

export class ListNotificationsUseCase implements IListNotificationsUseCase {
  constructor(private readonly repository: INotificationRepository) {}

  execute(
    userId: string,
    page: number,
    limit: number,
  ): Promise<NotificationPageDTO> {
    assertNotificationIdentity(userId);
    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 100
    )
      throw new BadRequestError(
        "Page must be positive and limit must be between 1 and 100",
      );
    return this.repository.list(userId, page, limit);
  }
}
