import { Types } from "mongoose";
import type { IWalletRepository } from "@application/interfaces/repositories/IWalletRepository.ts";
import type { WalletBalanceDTO, WalletLedgerEntryDTO, WalletLedgerPageDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import { WalletEntryStatus, WalletEntryType } from "@domain/enum/wallet-entry-type.enum.ts";
import { WalletModel } from "@infrastructure/database/mongodb/models/WalletModel.ts";
import { WalletLedgerEntryModel } from "@infrastructure/database/mongodb/models/WalletLedgerEntryModel.ts";

const toEntry = (entry: InstanceType<typeof WalletLedgerEntryModel>): WalletLedgerEntryDTO => ({
  entryId: entry._id.toString(), walletId: entry.walletId.toString(), type: entry.type, status: entry.status, amountMinor: entry.amountMinor,
  currency: entry.currency, sourceType: entry.sourceType, sourceId: entry.sourceId, idempotencyKey: entry.idempotencyKey,
  description: entry.description, createdAt: entry.createdAt.toISOString(),
});

export class WalletRepository implements IWalletRepository {
  async balance(ownerId: string, ownerType: "PATIENT" | "CLINIC"): Promise<WalletBalanceDTO> {
    const wallet = await WalletModel.findOne({ ownerId: new Types.ObjectId(ownerId), ownerType, currency: "INR" }).lean().exec();
    return { ownerId, ownerType, currency: "INR", availableMinor: wallet?.availableMinor ?? 0, pendingMinor: wallet?.pendingMinor ?? 0, asOf: new Date().toISOString() };
  }

  async ledger(input: { ownerId: string; ownerType: "PATIENT" | "CLINIC"; page: number; limit: number }): Promise<WalletLedgerPageDTO> {
    const query = { ownerId: new Types.ObjectId(input.ownerId), ownerType: input.ownerType };
    const [entries, totalItems] = await Promise.all([
      WalletLedgerEntryModel.find(query).sort({ createdAt: -1, _id: -1 }).skip((input.page - 1) * input.limit).limit(input.limit).exec(),
      WalletLedgerEntryModel.countDocuments(query).exec(),
    ]);
    return { items: entries.map(toEntry), page: input.page, limit: input.limit, totalItems, totalPages: Math.ceil(totalItems / input.limit) };
  }

}
