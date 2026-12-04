import type { INotificationPreferenceRepository } from "@application/interfaces/repositories/INotificationPreferenceRepository.ts";
import type { IGetNotificationPreferencesUseCase } from "@application/interfaces/use-cases/IGetNotificationPreferencesUseCase.ts";
import type { NotificationPreferencesDTO } from "@application/dto/notification/notification-preferences.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class GetNotificationPreferencesUseCase implements IGetNotificationPreferencesUseCase {
  constructor(private readonly repository: INotificationPreferenceRepository) {}

  execute(userId: string): Promise<NotificationPreferencesDTO> {
    if (!/^[a-f\d]{24}$/i.test(userId))
      throw new BadRequestError("Authenticated user identity is invalid");
    return this.repository.get(userId);
  }
}
