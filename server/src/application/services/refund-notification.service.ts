import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import type { NotificationType } from "@domain/enum/notification-type.enum.ts";

export class RefundNotificationService {
  constructor(private readonly notifications?: ICreateNotificationUseCase) {}

  async send(
    userId: string,
    type: NotificationType,
    title: string,
    message: string,
    targetPath: string,
    eventKey: string,
  ): Promise<void> {
    if (!this.notifications) return;
    try {
      await this.notifications.execute({
        userId,
        type,
        title,
        message,
        targetPath,
        eventKey,
      });
    } catch {
      // Notification delivery must not roll back or obscure the financial operation.
    }
  }
}
