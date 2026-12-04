import { Document, model, Schema, Types } from "mongoose";

export interface INotificationPreferenceDocument extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  queueUpdates: boolean;
  refundUpdates: boolean;
  accountUpdates: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<INotificationPreferenceDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    queueUpdates: { type: Boolean, default: true },
    refundUpdates: { type: Boolean, default: true },
    accountUpdates: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);
schema.index(
  { userId: 1 },
  { unique: true, name: "uniq_notification_preferences_user" },
);
export const NotificationPreferenceModel =
  model<INotificationPreferenceDocument>("NotificationPreference", schema);
