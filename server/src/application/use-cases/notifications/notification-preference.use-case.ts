import type { INotificationPreferenceRepository } from "@application/interfaces/repositories/INotificationPreferenceRepository.ts";
import type { INotificationPreferenceUseCase } from "@application/interfaces/use-cases/INotificationPreferenceUseCase.ts";
import type { NotificationPreferencesDTO } from "@application/dto/notification/notification-preferences.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class NotificationPreferenceUseCase implements INotificationPreferenceUseCase {
  constructor(private readonly repository: INotificationPreferenceRepository) {}
  get(userId: string): Promise<NotificationPreferencesDTO> { this.validateId(userId); return this.repository.get(userId); }
  update(userId: string, patch: Partial<NotificationPreferencesDTO>): Promise<NotificationPreferencesDTO> {
    this.validateId(userId);
    const entries = Object.entries(patch);
    if (!entries.length || entries.some(([key, value]) => !["queueUpdates", "refundUpdates", "accountUpdates"].includes(key) || typeof value !== "boolean")) throw new BadRequestError("Notification preference updates are invalid");
    return this.repository.update(userId, patch);
  }
  private validateId(userId: string) { if (!/^[a-f\d]{24}$/i.test(userId)) throw new BadRequestError("Authenticated user identity is invalid"); }
}
