import { Types } from "mongoose";
import type { INotificationPreferenceRepository } from "@application/interfaces/repositories/INotificationPreferenceRepository.ts";
import type { NotificationPreferencesDTO } from "@application/dto/notification/notification-preferences.dto.ts";
import { NotificationPreferenceModel } from "@infrastructure/database/mongodb/models/NotificationPreferenceModel.ts";

const toDTO = (
  data?: {
    queueUpdates?: boolean;
    refundUpdates?: boolean;
    accountUpdates?: boolean;
  } | null,
): NotificationPreferencesDTO => ({
  queueUpdates: data?.queueUpdates ?? true,
  refundUpdates: data?.refundUpdates ?? true,
  accountUpdates: data?.accountUpdates ?? true,
});

export class NotificationPreferenceRepository implements INotificationPreferenceRepository {
  async get(userId: string): Promise<NotificationPreferencesDTO> {
    const doc = await NotificationPreferenceModel.findOne({
      userId: new Types.ObjectId(userId),
    })
      .lean()
      .exec();
    return toDTO(doc);
  }
  async update(
    userId: string,
    patch: Partial<NotificationPreferencesDTO>,
  ): Promise<NotificationPreferencesDTO> {
    const doc = await NotificationPreferenceModel.findOneAndUpdate(
      { userId: new Types.ObjectId(userId) },
      { $set: patch, $setOnInsert: { userId: new Types.ObjectId(userId) } },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    )
      .lean()
      .exec();
    return toDTO(doc);
  }
}
