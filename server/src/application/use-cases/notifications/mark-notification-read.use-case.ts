import type { INotificationRepository } from "@application/interfaces/repositories/INotificationRepository.ts";
import type { IMarkNotificationReadUseCase } from "@application/interfaces/use-cases/notifications/IMarkNotificationReadUseCase.ts";
import type { NotificationDTO } from "@application/dto/notification/notification.dto.ts";
import { NotFoundError } from "@shared/errors/index.ts";
import { assertNotificationIdentity } from "@application/use-cases/notifications/notification-use-case.helpers.ts";

export class MarkNotificationReadUseCase implements IMarkNotificationReadUseCase {
  constructor(private readonly repository: INotificationRepository) {}

  async execute(
    userId: string,
    notificationId: string,
  ): Promise<NotificationDTO> {
    assertNotificationIdentity(userId);
    assertNotificationIdentity(notificationId);
    const notification = await this.repository.markRead(userId, notificationId);
    if (!notification) throw new NotFoundError("Notification");
    return notification;
  }
}
