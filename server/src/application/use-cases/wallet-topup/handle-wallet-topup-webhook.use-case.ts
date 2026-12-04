import { WalletTopupModel } from "@infrastructure/database/mongodb/models/WalletTopupModel.ts";
import { BadRequestError, ConflictError } from "@shared/errors/index.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { ICompleteWalletTopupUseCase } from "@application/interfaces/use-cases/wallet-topup/ICompleteWalletTopupUseCase.ts";
import type { IHandleWalletTopupWebhookUseCase } from "@application/interfaces/use-cases/wallet-topup/IHandleWalletTopupWebhookUseCase.ts";

export class HandleWalletTopupWebhookUseCase implements IHandleWalletTopupWebhookUseCase {
  constructor(
    private readonly gateway: IPaymentGateway,
    private readonly completeTopup: ICompleteWalletTopupUseCase,
  ) {}

  async execute(rawBody: Buffer, signature: string): Promise<void> {
    if (!this.gateway.verifyWebhookSignature(rawBody, signature))
      throw new BadRequestError("Webhook signature is invalid");
    let event: {
      id?: string;
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            currency?: string;
          };
        };
      };
    };
    try {
      event = JSON.parse(rawBody.toString("utf8")) as typeof event;
    } catch {
      throw new BadRequestError("Webhook payload is invalid");
    }
    const payment = event.payload?.payment?.entity;
    if (
      !payment?.id ||
      !payment.order_id ||
      !event.id ||
      !["payment.captured", "payment.failed"].includes(event.event ?? "")
    )
      return;
    const topup = await WalletTopupModel.findOne({
      providerOrderId: payment.order_id,
    }).exec();
    if (!topup) return;
    if (
      payment.amount !== topup.amountMinor ||
      payment.currency !== topup.currency
    )
      throw new BadRequestError("Webhook top-up does not match its order");
    if (topup.lastWebhookEventId === event.id) return;
    if (topup.status === "SUCCEEDED") {
      if (topup.providerPaymentId !== payment.id)
        throw new ConflictError(
          "Wallet order already completed with another payment reference",
        );
      await WalletTopupModel.updateOne(
        { _id: topup._id },
        { $set: { lastWebhookEventId: event.id } },
      ).exec();
      return;
    }
    if (topup.status === "FAILED" && event.event !== "payment.captured") return;
    if (topup.status === "FAILED" && event.event === "payment.captured")
      throw new ConflictError(
        "A failed wallet order later reported a captured payment and requires reconciliation",
      );
    if (event.event === "payment.failed") {
      await WalletTopupModel.updateOne(
        { _id: topup._id, status: "PENDING" },
        {
          $set: {
            status: "FAILED",
            providerPaymentId: payment.id,
            lastWebhookEventId: event.id,
          },
        },
      ).exec();
      return;
    }
    await this.completeTopup.execute({
      topup,
      providerPaymentId: payment.id,
      eventId: event.id,
    });
  }
}
