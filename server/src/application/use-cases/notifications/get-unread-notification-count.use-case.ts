import type { INotificationRepository } from "@application/interfaces/repositories/INotificationRepository.ts";
import type { IGetUnreadNotificationCountUseCase } from "@application/interfaces/use-cases/notifications/IGetUnreadNotificationCountUseCase.ts";
import { assertNotificationIdentity } from "@application/use-cases/notifications/notification-use-case.helpers.ts";

export class GetUnreadNotificationCountUseCase implements IGetUnreadNotificationCountUseCase {
  constructor(private readonly repository: INotificationRepository) {}

  execute(userId: string): Promise<number> {
    assertNotificationIdentity(userId);
    return this.repository.unreadCount(userId);
  }
}
