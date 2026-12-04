import { Types } from "mongoose";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { IWalletUseCase } from "@application/interfaces/use-cases/wallet/IWalletUseCase.ts";
import type { IWalletTopupUseCase, WalletTopupDTO, WalletTopupOrderDTO } from "@application/interfaces/use-cases/wallet-topup/IWalletTopupUseCase.ts";
import { WalletTopupModel, type IWalletTopupDocument } from "@infrastructure/database/mongodb/models/WalletTopupModel.ts";
import { BadRequestError, ConflictError, NotFoundError } from "@shared/errors/index.ts";

const dto = (row: IWalletTopupDocument): WalletTopupDTO => ({ topupId: row._id.toString(), amountMinor: row.amountMinor, currency: row.currency, status: row.status, createdAt: row.createdAt.toISOString() });

export class WalletTopupUseCase implements IWalletTopupUseCase {
  constructor(private readonly gateway: IPaymentGateway, private readonly wallet: IWalletUseCase) {}

  async createOrder(input: { patientId: string; amountMinor: number; idempotencyKey: string }): Promise<WalletTopupOrderDTO> {
    if (!Types.ObjectId.isValid(input.patientId)) throw new BadRequestError("Patient ID is invalid");
    if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor < 10000 || input.amountMinor > 10000000) throw new BadRequestError("Wallet top-up must be between ₹100 and ₹100,000");
    if (!/^[A-Za-z0-9._:-]{16,128}$/.test(input.idempotencyKey)) throw new BadRequestError("Idempotency key is invalid");
    const previous = await WalletTopupModel.findOne({ patientUserId: new Types.ObjectId(input.patientId), idempotencyKey: input.idempotencyKey }).exec();
    if (previous) {
      if (previous.amountMinor !== input.amountMinor) throw new ConflictError("This idempotency key was used for another top-up amount");
      if (previous.status !== "PENDING" || !previous.providerOrderId) throw new ConflictError("This top-up has already been completed or cannot be retried");
      return this.orderDTO(previous);
    }
    const topup = await WalletTopupModel.create({ patientUserId: new Types.ObjectId(input.patientId), amountMinor: input.amountMinor, currency: "INR", idempotencyKey: input.idempotencyKey, status: "PENDING" });
    try {
      const order = await this.gateway.createOrder(topup.amountMinor, topup.currency, `wallet_${topup._id.toString()}`);
      topup.providerOrderId = order.id;
      await topup.save();
      return this.orderDTO(topup);
    } catch (error) {
      await WalletTopupModel.deleteOne({ _id: topup._id, status: "PENDING", providerOrderId: null }).exec();
      throw error;
    }
  }

  async verify(input: { topupId: string; patientId: string; orderId: unknown; paymentId: unknown; signature: unknown }): Promise<WalletTopupDTO> {
    const topup = await this.owned(input.topupId, input.patientId);
    if (topup.status === "SUCCEEDED") return dto(topup);
    const payload = this.gateway.assertCheckoutPayload(input.orderId, input.paymentId, input.signature);
    if (payload.orderId !== topup.providerOrderId || !this.gateway.verifyCheckoutSignature(payload.orderId, payload.paymentId, payload.signature)) throw new BadRequestError("Top-up payment signature is invalid");
    const payment = await this.gateway.fetchPayment(payload.paymentId);
    if (payment.order_id !== topup.providerOrderId || payment.amount !== topup.amountMinor || payment.currency !== topup.currency) throw new BadRequestError("Top-up payment does not match the wallet order");
    if (payment.status !== "captured" || !payment.captured) throw new ConflictError("Top-up payment has not been captured");
    return this.complete(topup, payment.id);
  }

  async confirmTest(input: { topupId: string; patientId: string }): Promise<WalletTopupDTO> {
    if (this.gateway.getMode() !== "MOCK") throw new BadRequestError("Test top-ups are disabled");
    const topup = await this.owned(input.topupId, input.patientId);
    if (!topup.providerOrderId?.startsWith("test_order_")) throw new ConflictError("A test wallet order was not created");
    return this.complete(topup, `test_wallet_payment_${topup._id.toString()}`);
  }

  async handleWebhook(rawBody: Buffer, signature: string): Promise<void> {
    if (!this.gateway.verifyWebhookSignature(rawBody, signature)) throw new BadRequestError("Webhook signature is invalid");
    let event: { id?: string; event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string } } } };
    try { event = JSON.parse(rawBody.toString("utf8")) as typeof event; } catch { throw new BadRequestError("Webhook payload is invalid"); }
    const payment = event.payload?.payment?.entity;
    if (!payment?.id || !payment.order_id || !event.id || !["payment.captured", "payment.failed"].includes(event.event ?? "")) return;
    const topup = await WalletTopupModel.findOne({ providerOrderId: payment.order_id }).exec();
    if (!topup) return;
    if (payment.amount !== topup.amountMinor || payment.currency !== topup.currency) throw new BadRequestError("Webhook top-up does not match its order");
    if (topup.lastWebhookEventId === event.id) return;
    if (topup.status === "SUCCEEDED") {
      if (topup.providerPaymentId !== payment.id) throw new ConflictError("Wallet order already completed with another payment reference");
      await WalletTopupModel.updateOne({ _id: topup._id }, { $set: { lastWebhookEventId: event.id } }).exec();
      return;
    }
    if (topup.status === "FAILED" && event.event !== "payment.captured") return;
    if (topup.status === "FAILED" && event.event === "payment.captured") throw new ConflictError("A failed wallet order later reported a captured payment and requires reconciliation");
    if (event.event === "payment.failed") {
      await WalletTopupModel.updateOne({ _id: topup._id, status: "PENDING" }, { $set: { status: "FAILED", providerPaymentId: payment.id, lastWebhookEventId: event.id } }).exec();
      return;
    }
    await this.complete(topup, payment.id, event.id);
  }

  private async complete(topup: IWalletTopupDocument, providerPaymentId: string, eventId?: string): Promise<WalletTopupDTO> {
    await this.wallet.creditTopup({ ownerId: topup.patientUserId.toString(), topupId: topup._id.toString(), amountMinor: topup.amountMinor });
    const saved = await WalletTopupModel.findOneAndUpdate({ _id: topup._id, status: "PENDING" }, { $set: { status: "SUCCEEDED", providerPaymentId, ...(eventId ? { lastWebhookEventId: eventId } : {}) } }, { returnDocument: "after" }).exec();
    if (saved) return dto(saved);
    const current = await WalletTopupModel.findById(topup._id).exec();
    if (!current || current.status !== "SUCCEEDED") throw new ConflictError("Wallet top-up was credited but its status needs reconciliation");
    return dto(current);
  }

  private async owned(id: string, patientId: string) {
    if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(patientId)) throw new BadRequestError("Top-up or patient ID is invalid");
    const topup = await WalletTopupModel.findOne({ _id: new Types.ObjectId(id), patientUserId: new Types.ObjectId(patientId) }).exec();
    if (!topup) throw new NotFoundError("Wallet top-up");
    return topup;
  }

  private orderDTO(topup: IWalletTopupDocument): WalletTopupOrderDTO {
    if (!topup.providerOrderId) throw new ConflictError("Wallet order is not ready");
    const mode = topup.providerOrderId.startsWith("test_order_") ? "MOCK" : "RAZORPAY";
    return { topupId: topup._id.toString(), amountMinor: topup.amountMinor, currency: topup.currency, orderId: topup.providerOrderId, keyId: mode === "MOCK" ? "" : this.gateway.getPublicKeyId(), mode };
  }
}
