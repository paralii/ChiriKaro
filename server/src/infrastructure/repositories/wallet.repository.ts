import mongoose, { Types } from "mongoose";
import type { IWalletRepository } from "@application/interfaces/repositories/IWalletRepository.ts";
import type {
  WalletBalanceDTO,
  WalletLedgerEntryDTO,
  WalletLedgerPageDTO,
  WalletListDTO,
  WalletListFilters,
} from "@application/dto/billing/financial-contracts.dto.ts";
import {
  WalletEntryStatus,
  WalletEntryType,
} from "@domain/enum/wallet-entry-type.enum.ts";
import { WalletModel } from "@infrastructure/database/mongodb/models/WalletModel.ts";
import { WalletLedgerEntryModel } from "@infrastructure/database/mongodb/models/WalletLedgerEntryModel.ts";
import { ConflictError } from "@shared/errors/index.ts";

const toEntry = (
  entry: InstanceType<typeof WalletLedgerEntryModel>,
): WalletLedgerEntryDTO => ({
  entryId: entry._id.toString(),
  walletId: entry.walletId.toString(),
  type: entry.type,
  status: entry.status,
  amountMinor: entry.amountMinor,
  currency: entry.currency,
  sourceType: entry.sourceType,
  sourceId: entry.sourceId,
  idempotencyKey: entry.idempotencyKey,
  description: entry.description,
  createdAt: entry.createdAt.toISOString(),
});

export class WalletRepository implements IWalletRepository {
  async list(filters: WalletListFilters): Promise<WalletListDTO> {
    const query = filters.ownerType ? { ownerType: filters.ownerType } : {};
    const [wallets, totalItems] = await Promise.all([
      WalletModel.find(query).sort({ updatedAt: -1, _id: -1 })
        .skip((filters.page - 1) * filters.limit).limit(filters.limit).lean().exec(),
      WalletModel.countDocuments(query).exec(),
    ]);
    const items = await Promise.all(wallets.map(async (wallet) => {
      const balance = await this.balance(wallet.ownerId.toString(), wallet.ownerType);
      return { ...balance, availableMinor: wallet.availableMinor, pendingMinor: wallet.pendingMinor, asOf: wallet.updatedAt.toISOString() };
    }));
    return { items, page: filters.page, limit: filters.limit, totalItems, totalPages: Math.ceil(totalItems / filters.limit) };
  }
  async balance(
    ownerId: string,
    ownerType: "PATIENT" | "CLINIC",
  ): Promise<WalletBalanceDTO> {
    const owner = new Types.ObjectId(ownerId);
    const [totals] = await WalletLedgerEntryModel.aggregate<{
      availableMinor: number;
      pendingMinor: number;
    }>([
      { $match: { ownerId: owner, ownerType, currency: "INR" } },
      {
        $group: {
          _id: null,
          availableMinor: {
            $sum: {
              $cond: [
                { $eq: ["$status", WalletEntryStatus.POSTED] },
                {
                  $cond: [
                    {
                      $in: [
                        "$type",
                        [
                          WalletEntryType.CREDIT,
                          WalletEntryType.REFUND,
                          WalletEntryType.ADJUSTMENT_CREDIT,
                        ],
                      ],
                    },
                    "$amountMinor",
                    {
                      $cond: [
                        {
                          $in: [
                            "$type",
                            [
                              WalletEntryType.DEBIT,
                              WalletEntryType.ADJUSTMENT_DEBIT,
                              WalletEntryType.REVERSAL,
                              WalletEntryType.BOOKING_DEBIT,
                            ],
                          ],
                        },
                        { $multiply: ["$amountMinor", -1] },
                        0,
                      ],
                    },
                  ],
                },
                0,
              ],
            },
          },
          pendingMinor: {
            $sum: {
              $cond: [
                { $eq: ["$status", WalletEntryStatus.PENDING] },
                "$amountMinor",
                0,
              ],
            },
          },
        },
      },
    ]).exec();
    return {
      ownerId,
      ownerType,
      currency: "INR",
      availableMinor: totals?.availableMinor ?? 0,
      pendingMinor: totals?.pendingMinor ?? 0,
      asOf: new Date().toISOString(),
    };
  }

  async creditRefund(input: {
    ownerId: string;
    refundId: string;
    amountMinor: number;
  }): Promise<void> {
    await this.postPatientEntry({
      ...input,
      type: WalletEntryType.REFUND,
      sourceType: "REFUND",
      sourceId: input.refundId,
      idempotencyKey: `refund:${input.refundId}:wallet-credit`,
      description: "Cancellation refund credited to wallet",
      direction: "CREDIT",
    });
  }

  async creditTopup(input: {
    ownerId: string;
    topupId: string;
    amountMinor: number;
  }): Promise<void> {
    await this.postPatientEntry({
      ownerId: input.ownerId,
      amountMinor: input.amountMinor,
      type: WalletEntryType.CREDIT,
      sourceType: "PAYMENT",
      sourceId: input.topupId,
      idempotencyKey: `wallet-topup:${input.topupId}:credit`,
      description: "Wallet top-up",
      direction: "CREDIT",
    });
  }

  async debitBooking(input: {
    ownerId: string;
    bookingId: string;
    amountMinor: number;
  }): Promise<void> {
    await this.postPatientEntry({
      ownerId: input.ownerId,
      amountMinor: input.amountMinor,
      type: WalletEntryType.BOOKING_DEBIT,
      sourceType: "PAYMENT",
      sourceId: input.bookingId,
      idempotencyKey: `booking:${input.bookingId}:wallet-debit`,
      description: "Appointment paid from wallet",
      direction: "DEBIT",
    });
  }

  async reverseBookingDebit(input: {
    ownerId: string;
    bookingId: string;
    amountMinor: number;
  }): Promise<void> {
    await this.postPatientEntry({
      ownerId: input.ownerId,
      amountMinor: input.amountMinor,
      type: WalletEntryType.ADJUSTMENT_CREDIT,
      sourceType: "REVERSAL",
      sourceId: `booking:${input.bookingId}`,
      idempotencyKey: `booking:${input.bookingId}:wallet-reversal`,
      description: "Wallet payment reversed because booking did not complete",
      direction: "CREDIT",
    });
  }

  private async postPatientEntry(input: {
    ownerId: string;
    amountMinor: number;
    type: WalletEntryType;
    sourceType: "PAYMENT" | "REFUND" | "REVERSAL";
    sourceId: string;
    idempotencyKey: string;
    description: string;
    direction: "CREDIT" | "DEBIT";
  }): Promise<void> {
    const ownerId = new Types.ObjectId(input.ownerId);
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const wallet = await WalletModel.findOneAndUpdate(
          { ownerId, ownerType: "PATIENT", currency: "INR" },
          {
            $setOnInsert: {
              ownerId,
              ownerType: "PATIENT",
              currency: "INR",
              availableMinor: 0,
              pendingMinor: 0,
            },
          },
          {
            upsert: true,
            returnDocument: "after",
            setDefaultsOnInsert: true,
            session,
          },
        ).exec();
        const existing = await WalletLedgerEntryModel.findOne({
          ownerId,
          idempotencyKey: input.idempotencyKey,
        })
          .session(session)
          .exec();
        if (existing) {
          if (
            existing.amountMinor !== input.amountMinor ||
            existing.type !== input.type ||
            existing.sourceId !== input.sourceId ||
            existing.status !== WalletEntryStatus.POSTED
          )
            throw new ConflictError(
              "Wallet operation conflicts with a prior ledger entry",
            );
          return;
        }
        if (input.direction === "DEBIT") {
          const updated = await WalletModel.findOneAndUpdate(
            { _id: wallet._id, availableMinor: { $gte: input.amountMinor } },
            { $inc: { availableMinor: -input.amountMinor } },
            { returnDocument: "after", session },
          ).exec();
          if (!updated)
            throw new ConflictError(
              "Wallet balance is insufficient for this appointment",
            );
        } else {
          await WalletModel.updateOne(
            { _id: wallet._id },
            { $inc: { availableMinor: input.amountMinor } },
            { session },
          ).exec();
        }
        await new WalletLedgerEntryModel({
          walletId: wallet._id,
          ownerId,
          ownerType: "PATIENT",
          type: input.type,
          status: WalletEntryStatus.POSTED,
          amountMinor: input.amountMinor,
          currency: "INR",
          sourceType: input.sourceType,
          sourceId: input.sourceId,
          idempotencyKey: input.idempotencyKey,
          description: input.description,
        }).save({ session });
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      const existing = await WalletLedgerEntryModel.findOne({
        ownerId,
        idempotencyKey: input.idempotencyKey,
      })
        .lean()
        .exec();
      if (
        !existing ||
        existing.amountMinor !== input.amountMinor ||
        existing.type !== input.type ||
        existing.sourceId !== input.sourceId ||
        existing.status !== WalletEntryStatus.POSTED
      )
        throw new ConflictError(
          "Wallet operation conflicts with an existing ledger entry",
        );
    } finally {
      await session.endSession();
    }
  }

  async ledger(input: {
    ownerId: string;
    ownerType: "PATIENT" | "CLINIC";
    page: number;
    limit: number;
  }): Promise<WalletLedgerPageDTO> {
    const query = {
      ownerId: new Types.ObjectId(input.ownerId),
      ownerType: input.ownerType,
    };
    const [entries, totalItems] = await Promise.all([
      WalletLedgerEntryModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip((input.page - 1) * input.limit)
        .limit(input.limit)
        .exec(),
      WalletLedgerEntryModel.countDocuments(query).exec(),
    ]);
    return {
      items: entries.map(toEntry),
      page: input.page,
      limit: input.limit,
      totalItems,
      totalPages: Math.ceil(totalItems / input.limit),
    };
  }
}
