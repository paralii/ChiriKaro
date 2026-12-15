import { Types } from "mongoose";
import type { INotificationRepository } from "@application/interfaces/repositories/INotificationRepository.ts";
import type {
  NotificationDTO,
  NotificationPageDTO,
} from "@application/dto/notification/notification.dto.ts";
import {
  NotificationModel,
  type INotificationDocument,
} from "@infrastructure/database/mongodb/models/NotificationModel.ts";
import { notificationSocketHub } from "@infrastructure/websocket/notification-socket.hub.ts";
import { NotificationPreferenceModel } from "@infrastructure/database/mongodb/models/NotificationPreferenceModel.ts";

const dto = (n: INotificationDocument): NotificationDTO => ({
  notificationId: n._id.toString(),
  type: n.type,
  title: n.title,
  message: n.message,
  targetPath: n.targetPath,
  readAt: n.readAt?.toISOString() ?? null,
  createdAt: n.createdAt.toISOString(),
});

export class NotificationRepository implements INotificationRepository {
  async create(input: {
    userId: string;
    type: NotificationDTO["type"];
    title: string;
    message: string;
    targetPath?: string | null;
    eventKey: string;
  }): Promise<void> {
    try {
      const preferenceField = input.type.startsWith("QUEUE_")
        ? "queueUpdates"
        : input.type.startsWith("REFUND_") ||
            input.type.startsWith("APPOINTMENT_PAYMENT_") ||
            input.type.startsWith("APPOINTMENT_CANCELLATION_")
          ? "refundUpdates"
          : "accountUpdates";
      const preference = await NotificationPreferenceModel.findOne({
        userId: new Types.ObjectId(input.userId),
      })
        .select({ [preferenceField]: 1 })
        .lean()
        .exec();
      if (preference && preference[preferenceField] === false) return;
      const notification = await NotificationModel.create({
        userId: new Types.ObjectId(input.userId),
        type: input.type,
        title: input.title,
        message: input.message,
        targetPath: input.targetPath ?? null,
        eventKey: input.eventKey,
      });
      notificationSocketHub.publish(input.userId, dto(notification));
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  async list(
    userId: string,
    page: number,
    limit: number,
  ): Promise<NotificationPageDTO> {
    const filter = { userId: new Types.ObjectId(userId) };
    const [docs, totalItems] = await Promise.all([
      NotificationModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      NotificationModel.countDocuments(filter).exec(),
    ]);
    return {
      items: docs.map(dto),
      page,
      limit,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
    };
  }
  unreadCount(userId: string): Promise<number> {
    return NotificationModel.countDocuments({
      userId: new Types.ObjectId(userId),
      readAt: null,
    }).exec();
  }
  async markRead(
    userId: string,
    notificationId: string,
  ): Promise<NotificationDTO | null> {
    const doc = await NotificationModel.findOneAndUpdate(
      {
        _id: new Types.ObjectId(notificationId),
        userId: new Types.ObjectId(userId),
      },
      { $set: { readAt: new Date() } },
      { returnDocument: "after" },
    ).exec();
    return doc ? dto(doc) : null;
  }
  markAllRead(userId: string): Promise<number> {
    return NotificationModel.updateMany(
      { userId: new Types.ObjectId(userId), readAt: null },
      { $set: { readAt: new Date() } },
    ).then((result) => result.modifiedCount);
  }
}
