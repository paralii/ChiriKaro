import type { IWalletRepository } from "@application/interfaces/repositories/IWalletRepository.ts";
import type { IWalletUseCase } from "@application/interfaces/use-cases/wallet/IWalletUseCase.ts";
import type { WalletBalanceDTO, WalletFilters, WalletLedgerPageDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";

export class WalletUseCase implements IWalletUseCase {
  constructor(private readonly repository: IWalletRepository) {}
  balance(ownerId: string, ownerType: "PATIENT" | "CLINIC"): Promise<WalletBalanceDTO> {
    if (!/^[a-f\d]{24}$/i.test(ownerId)) throw new BadRequestError("Wallet owner ID is invalid");
    return this.repository.balance(ownerId, ownerType);
  }
  ledger(filters: WalletFilters): Promise<WalletLedgerPageDTO> {
    if (!Number.isSafeInteger(filters.page) || filters.page < 1 || !Number.isSafeInteger(filters.limit) || filters.limit < 1 || filters.limit > 100) throw new BadRequestError("Page must be positive and limit must be between 1 and 100");
    if (!/^[a-f\d]{24}$/i.test(filters.ownerId)) throw new BadRequestError("Wallet owner ID is invalid");
    return this.repository.ledger(filters);
  }
  creditRefund(input: { ownerId: string; refundId: string; amountMinor: number }): Promise<void> {
    if (!/^[a-f\d]{24}$/i.test(input.ownerId) || !/^[a-f\d]{24}$/i.test(input.refundId)) throw new BadRequestError("Wallet owner or refund ID is invalid");
    if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor < 1) throw new BadRequestError("Wallet credit amount is invalid");
    return this.repository.creditRefund(input);
  }
  creditTopup(input: { ownerId: string; topupId: string; amountMinor: number }): Promise<void> {
    if (!/^[a-f\d]{24}$/i.test(input.ownerId) || !/^[a-f\d]{24}$/i.test(input.topupId) || !Number.isSafeInteger(input.amountMinor) || input.amountMinor < 1) throw new BadRequestError("Wallet top-up details are invalid");
    return this.repository.creditTopup(input);
  }
  debitBooking(input: { ownerId: string; bookingId: string; amountMinor: number }): Promise<void> {
    if (!/^[a-f\d]{24}$/i.test(input.ownerId) || !/^[a-f\d]{24}$/i.test(input.bookingId) || !Number.isSafeInteger(input.amountMinor) || input.amountMinor < 1) throw new BadRequestError("Wallet booking details are invalid");
    return this.repository.debitBooking(input);
  }
  reverseBookingDebit(input: { ownerId: string; bookingId: string; amountMinor: number }): Promise<void> {
    if (!/^[a-f\d]{24}$/i.test(input.ownerId) || !/^[a-f\d]{24}$/i.test(input.bookingId) || !Number.isSafeInteger(input.amountMinor) || input.amountMinor < 1) throw new BadRequestError("Wallet reversal details are invalid");
    return this.repository.reverseBookingDebit(input);
  }
}
