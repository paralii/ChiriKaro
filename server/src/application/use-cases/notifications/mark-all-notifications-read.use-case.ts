import type { INotificationRepository } from "@application/interfaces/repositories/INotificationRepository.ts";
import type { IMarkAllNotificationsReadUseCase } from "@application/interfaces/use-cases/notifications/IMarkAllNotificationsReadUseCase.ts";
import { assertNotificationIdentity } from "@application/use-cases/notifications/notification-use-case.helpers.ts";

export class MarkAllNotificationsReadUseCase implements IMarkAllNotificationsReadUseCase {
  constructor(private readonly repository: INotificationRepository) {}

  execute(userId: string): Promise<number> {
    assertNotificationIdentity(userId);
    return this.repository.markAllRead(userId);
  }
}
