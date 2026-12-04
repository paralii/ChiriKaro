import type { INotificationPreferenceRepository } from "@application/interfaces/repositories/INotificationPreferenceRepository.ts";
import type { IUpdateNotificationPreferencesUseCase } from "@application/interfaces/use-cases/IUpdateNotificationPreferencesUseCase.ts";
import type { NotificationPreferencesDTO } from "@application/dto/notification/notification-preferences.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";

const ALLOWED_FIELDS = ["queueUpdates", "refundUpdates", "accountUpdates"];

export class UpdateNotificationPreferencesUseCase implements IUpdateNotificationPreferencesUseCase {
  constructor(private readonly repository: INotificationPreferenceRepository) {}

  execute(
    userId: string,
    patch: Partial<NotificationPreferencesDTO>,
  ): Promise<NotificationPreferencesDTO> {
    if (!/^[a-f\d]{24}$/i.test(userId))
      throw new BadRequestError("Authenticated user identity is invalid");
    const entries = Object.entries(patch);
    if (
      !entries.length ||
      entries.some(
        ([key, value]) =>
          !ALLOWED_FIELDS.includes(key) || typeof value !== "boolean",
      )
    )
      throw new BadRequestError("Notification preference updates are invalid");
    return this.repository.update(userId, patch);
  }
}
