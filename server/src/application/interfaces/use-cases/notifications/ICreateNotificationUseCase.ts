import type { NotificationType } from "@domain/enum/notification-type.enum.ts";

export interface ICreateNotificationUseCase {
  execute(input: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    targetPath?: string | null;
    eventKey: string;
  }): Promise<void>;
}
