import type { INotificationRepository } from "@application/interfaces/repositories/INotificationRepository.ts";
import type { INotificationUseCase } from "@application/interfaces/use-cases/INotificationUseCase.ts";
import type { NotificationDTO, NotificationPageDTO } from "@application/dto/notification/notification.dto.ts";
import { BadRequestError, NotFoundError } from "@shared/errors/index.ts";
const isId = (value: string) => /^[a-f\d]{24}$/i.test(value);

export class NotificationUseCase implements INotificationUseCase {
  constructor(private readonly repository: INotificationRepository) {}
  async create(input: { userId: string; type: NotificationDTO['type']; title: string; message: string; targetPath?: string | null; eventKey: string }): Promise<void> {
    if (!isId(input.userId) || !input.eventKey.trim() || input.eventKey.length > 200 || !input.title.trim() || input.title.length > 160 || !input.message.trim() || input.message.length > 500) throw new BadRequestError("Notification data is invalid");
    return this.repository.create(input);
  }
  list(userId: string, page: number, limit: number): Promise<NotificationPageDTO> {
    this.assertId(userId);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new BadRequestError("Page must be positive and limit must be between 1 and 100");
    return this.repository.list(userId, page, limit);
  }
  unreadCount(userId: string): Promise<number> { this.assertId(userId); return this.repository.unreadCount(userId); }
  async markRead(userId: string, notificationId: string): Promise<NotificationDTO> {
    this.assertId(userId); this.assertId(notificationId);
    const notification = await this.repository.markRead(userId, notificationId);
    if (!notification) throw new NotFoundError("Notification");
    return notification;
  }
  markAllRead(userId: string): Promise<number> { this.assertId(userId); return this.repository.markAllRead(userId); }
  private assertId(value: string) { if (!isId(value)) throw new BadRequestError("Notification identity is invalid"); }
}
