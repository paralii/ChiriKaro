import { Document, model, Schema, Types } from "mongoose";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";

export interface INotificationDocument extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  targetPath: string | null;
  eventKey: string;
  readAt: Date | null;
  createdAt: Date;
}

const schema = new Schema<INotificationDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    type: {
      type: String,
      required: true,
      enum: Object.values(NotificationType),
      immutable: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
      immutable: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
      immutable: true,
    },
    targetPath: {
      type: String,
      default: null,
      maxlength: 500,
      immutable: true,
    },
    eventKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
      immutable: true,
    },
    readAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now, immutable: true },
  },
  { versionKey: false },
);

schema.index(
  { userId: 1, createdAt: -1, _id: -1 },
  { name: "notification_user_date" },
);
schema.index(
  { userId: 1, readAt: 1, createdAt: -1 },
  { name: "notification_user_unread" },
);
schema.index(
  { userId: 1, eventKey: 1 },
  { unique: true, name: "uniq_user_notification_event" },
);

export const NotificationModel = model<INotificationDocument>(
  "Notification",
  schema,
);
