import type { INotificationRepository } from "@application/interfaces/repositories/INotificationRepository.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import type { NotificationDTO } from "@application/dto/notification/notification.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class CreateNotificationUseCase implements ICreateNotificationUseCase {
  constructor(private readonly repository: INotificationRepository) {}

  execute(input: {
    userId: string;
    type: NotificationDTO["type"];
    title: string;
    message: string;
    targetPath?: string | null;
    eventKey: string;
  }): Promise<void> {
    if (
      !/^[a-f\d]{24}$/i.test(input.userId) ||
      !input.eventKey.trim() ||
      input.eventKey.length > 200 ||
      !input.title.trim() ||
      input.title.length > 160 ||
      !input.message.trim() ||
      input.message.length > 500
    )
      throw new BadRequestError("Notification data is invalid");
    return this.repository.create(input);
  }
}
