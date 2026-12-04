import mongoose, { Types } from "mongoose";
import { databaseConfig } from "@infrastructure/database/mongodb/database.config.ts";
import { logger } from "@infrastructure/logger/logger.js";
import { AppointmentModel } from "@infrastructure/database/mongodb/models/AppointmentModel.ts";
import { AppointmentDayAllocationModel } from "@infrastructure/database/mongodb/models/AppointmentDayAllocationModel.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
import { QueueEntryModel } from "@infrastructure/database/mongodb/models/QueueEntryModel.ts";
import { QueueSequenceModel } from "@infrastructure/database/mongodb/models/QueueSequenceModel.ts";
import { SettlementModel } from "@infrastructure/database/mongodb/models/SettlementModel.ts";
import { RefundModel } from "@infrastructure/database/mongodb/models/RefundModel.ts";
import { WalletModel } from "@infrastructure/database/mongodb/models/WalletModel.ts";
import { WalletLedgerEntryModel } from "@infrastructure/database/mongodb/models/WalletLedgerEntryModel.ts";
import { NotificationModel } from "@infrastructure/database/mongodb/models/NotificationModel.ts";
import { NotificationPreferenceModel } from "@infrastructure/database/mongodb/models/NotificationPreferenceModel.ts";
import { WalletTopupModel } from "@infrastructure/database/mongodb/models/WalletTopupModel.ts";

export class MongoDatabase {
  private isConnecting = false;

  public async connect(): Promise<void> {
    if (mongoose.connection.readyState === 1) {
      logger.info("MongoDB is already connected");
      return;
    }

    if (this.isConnecting) {
      await mongoose.connection.asPromise();
      return;
    }

    this.isConnecting = true;

    try {
      mongoose.set("strictQuery", true);

      await mongoose.connect(databaseConfig.uri);
      await Promise.all([
        AppointmentModel.init(),
        AppointmentDayAllocationModel.init(),
        AppointmentPaymentModel.init(),
        QueueEntryModel.init(),
        QueueSequenceModel.init(),
        SettlementModel.init(),
        RefundModel.init(),
        WalletModel.init(),
        WalletLedgerEntryModel.init(),
        WalletTopupModel.init(),
        NotificationModel.init(),
        NotificationPreferenceModel.init(),
      ]);
      await AppointmentPaymentModel.updateMany(
        { refundReservedAmountMinor: { $exists: false } },
        { $set: { refundReservedAmountMinor: 0 } },
      ).exec();
      await RefundModel.updateMany(
        { destination: { $exists: false } },
        { $set: { destination: "ORIGINAL_PAYMENT_METHOD" } },
      ).exec();
      const legacyRefunds = await RefundModel.aggregate<{
        _id: Types.ObjectId;
        clinicId: Types.ObjectId;
      }>([
        { $match: { clinicId: { $exists: false } } },
        {
          $lookup: {
            from: "appointments",
            localField: "appointmentId",
            foreignField: "_id",
            as: "appointment",
          },
        },
        { $unwind: "$appointment" },
        { $project: { _id: 1, clinicId: "$appointment.clinicId" } },
      ]).exec();
      if (legacyRefunds.length)
        await RefundModel.bulkWrite(
          legacyRefunds.map((refund) => ({
            updateOne: {
              filter: { _id: refund._id, clinicId: { $exists: false } },
              update: { $set: { clinicId: refund.clinicId } },
            },
          })),
        );
      logger.info("MongoDB connected successfully");
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      logger.error(`MongoDB connection failed: ${err.message}`);
      throw err;
    } finally {
      this.isConnecting = false;
    }
  }

  public async disconnect(): Promise<void> {
    if (mongoose.connection.readyState === 0) {
      return;
    }

    try {
      await mongoose.disconnect();

      logger.info("MongoDB disconnected gracefully");
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      logger.error(`Error disconnecting MongoDB: ${err.message}`);
      throw err;
    }
  }

  public getConnectionState(): boolean {
    return mongoose.connection.readyState === 1;
  }
}
