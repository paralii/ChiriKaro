import { Types } from "mongoose";
import type {
  RefundDTO,
  RefundFilters,
  RefundPageDTO,
} from "@application/dto/billing/financial-contracts.dto.ts";
import type { IRefundRepository } from "@application/interfaces/repositories/IRefundRepository.ts";
import { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import { AppointmentStatus } from "@domain/enum/appointment-status.enum.ts";
import type { RefundDestination } from "@domain/enum/refund-destination.enum.ts";
import { RefundDestination as RefundDestinationValue } from "@domain/enum/refund-destination.enum.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
import { AppointmentModel } from "@infrastructure/database/mongodb/models/AppointmentModel.ts";
import {
  RefundModel,
  type IRefundDocument,
} from "@infrastructure/database/mongodb/models/RefundModel.ts";
import { ConflictError, NotFoundError } from "@shared/errors/index.ts";

const dto = (d: IRefundDocument): RefundDTO => ({
  refundId: d._id.toString(),
  paymentId: d.paymentId.toString(),
  appointmentId: d.appointmentId.toString(),
  patientId: d.patientUserId.toString(),
  amountMinor: d.amountMinor,
  currency: d.currency,
  status: d.status,
  destination: d.destination,
  reason: d.reason,
  providerRefundId: d.providerRefundId,
  requestedAt: d.createdAt.toISOString(),
  reviewedAt: d.reviewedAt?.toISOString() ?? null,
  processedAt: d.processedAt?.toISOString() ?? null,
});

export class RefundRepository implements IRefundRepository {
  async list(filters: RefundFilters): Promise<RefundPageDTO> {
    const query: Record<string, unknown> = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.patientId
        ? { patientUserId: new Types.ObjectId(filters.patientId) }
        : {}),
    };
    if (filters.clinicId) query.clinicId = new Types.ObjectId(filters.clinicId);
    const [docs, totalItems] = await Promise.all([
      RefundModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip((filters.page - 1) * filters.limit)
        .limit(filters.limit)
        .exec(),
      RefundModel.countDocuments(query).exec(),
    ]);
    return {
      items: docs.map(dto),
      page: filters.page,
      limit: filters.limit,
      totalItems,
      totalPages: Math.ceil(totalItems / filters.limit),
    };
  }

  async getById(
    id: string,
    scope: { patientId?: string; clinicId?: string } = {},
  ): Promise<RefundDTO | null> {
    const doc = await RefundModel.findOne({
      _id: new Types.ObjectId(id),
      ...(scope.patientId
        ? { patientUserId: new Types.ObjectId(scope.patientId) }
        : {}),
      ...(scope.clinicId
        ? { clinicId: new Types.ObjectId(scope.clinicId) }
        : {}),
    }).exec();
    if (!doc) return null;
    return dto(doc);
  }

  async getProviderPaymentId(paymentId: string): Promise<string | null> {
    const payment = await AppointmentPaymentModel.findById(paymentId)
      .select({ providerPaymentId: 1 })
      .lean()
      .exec();
    return payment?.providerPaymentId ?? null;
  }

  async reserveFailedRefundRetry(
    paymentId: string,
    amountMinor: number,
  ): Promise<{ providerPaymentId: string | null } | null> {
    const payment = await AppointmentPaymentModel.findOneAndUpdate(
      {
        _id: paymentId,
        status: PaymentStatus.SUCCEEDED,
        refundReservedAmountMinor: 0,
        activeSettlementId: null,
        completedSettlementId: null,
      },
      {
        $set: {
          refundReservedAmountMinor: amountMinor,
          refundReviewStatus: "PENDING_REVIEW",
        },
      },
      { returnDocument: "after" },
    )
      .select({ providerPaymentId: 1 })
      .lean()
      .exec();

    return payment
      ? { providerPaymentId: payment.providerPaymentId ?? null }
      : null;
  }

  async releaseFailedRefundRetry(
    paymentId: string,
    amountMinor: number,
  ): Promise<void> {
    await AppointmentPaymentModel.updateOne(
      { _id: paymentId, refundReservedAmountMinor: amountMinor },
      {
        $set: {
          refundReservedAmountMinor: 0,
          refundReviewStatus: "NOT_REQUIRED",
        },
      },
    ).exec();
  }

  async request(input: {
    appointmentId: string;
    patientId: string;
    idempotencyKey: string;
    reason: string;
    destination: RefundDestination;
  }): Promise<RefundDTO> {
    const prior = await RefundModel.findOne({
      patientUserId: input.patientId,
      idempotencyKey: input.idempotencyKey,
    }).exec();
    if (prior) {
      if (prior.appointmentId.toString() !== input.appointmentId)
        throw new ConflictError(
          "Idempotency key was already used for another refund",
        );
      return dto(prior);
    }
    const appointment = await AppointmentModel.findOne({
      _id: input.appointmentId,
      patientUserId: input.patientId,
    })
      .select({ status: 1, clinicId: 1 })
      .lean()
      .exec();
    if (!appointment) throw new NotFoundError("Appointment");
    if (appointment.status !== AppointmentStatus.CANCELLED)
      throw new ConflictError(
        "Refund requests are available only for cancelled appointments",
      );
    const payment = await AppointmentPaymentModel.findOne({
      appointmentId: input.appointmentId,
      patientUserId: input.patientId,
      status: PaymentStatus.SUCCEEDED,
    }).exec();
    if (!payment || !payment.providerPaymentId)
      throw new ConflictError(
        "A captured provider payment is required for a refund",
      );
    if (payment.activeSettlementId || payment.completedSettlementId)
      throw new ConflictError(
        "A payment allocated to a settlement cannot be refunded",
      );
    const successful = await RefundModel.aggregate<{ total: number }>([
      { $match: { paymentId: payment._id, status: RefundStatus.SUCCEEDED } },
      { $group: { _id: null, total: { $sum: "$amountMinor" } } },
    ]).exec();
    const amount = payment.amountMinor - (successful[0]?.total ?? 0);
    if (amount < 1 || payment.refundReservedAmountMinor > 0)
      throw new ConflictError(
        "This payment already has an active or completed refund",
      );
    const reservation = await AppointmentPaymentModel.findOneAndUpdate(
      {
        _id: payment._id,
        status: PaymentStatus.SUCCEEDED,
        refundReservedAmountMinor: 0,
        activeSettlementId: null,
        completedSettlementId: null,
      },
      {
        $set: {
          refundReservedAmountMinor: amount,
          refundReviewStatus: "PENDING_REVIEW",
        },
      },
      { returnDocument: "after" },
    ).exec();
    if (!reservation) {
      const duplicate = await RefundModel.findOne({
        patientUserId: input.patientId,
        idempotencyKey: input.idempotencyKey,
      }).exec();
      if (
        duplicate &&
        duplicate.appointmentId.toString() === input.appointmentId
      )
        return dto(duplicate);
      throw new ConflictError(
        "Payment was updated by another financial operation",
      );
    }
    try {
      const created = await RefundModel.create({
        paymentId: payment._id,
        appointmentId: payment.appointmentId,
        clinicId: appointment.clinicId,
        patientUserId: payment.patientUserId,
        amountMinor: amount,
        currency: "INR",
        status: RefundStatus.PENDING_REVIEW,
        destination: input.destination,
        reason: input.reason,
        idempotencyKey: input.idempotencyKey,
        requestedBy: new Types.ObjectId(input.patientId),
      });
      return dto(created);
    } catch (error) {
      await AppointmentPaymentModel.updateOne(
        { _id: payment._id, refundReservedAmountMinor: amount },
        { $set: { refundReservedAmountMinor: 0 } },
      ).exec();
      if ((error as { code?: number }).code === 11000) {
        const duplicate = await RefundModel.findOne({
          patientUserId: input.patientId,
          idempotencyKey: input.idempotencyKey,
        }).exec();
        if (duplicate) return dto(duplicate);
      }
      throw error;
    }
  }

  async review(input: {
    id: string;
    actorId: string;
    clinicId: string;
    status: RefundStatus.REJECTED | RefundStatus.APPROVED;
  }): Promise<RefundDTO | null> {
    const now = new Date();
    const doc = await RefundModel.findOneAndUpdate(
      {
        _id: input.id,
        clinicId: new Types.ObjectId(input.clinicId),
        status: RefundStatus.PENDING_REVIEW,
      },
      {
        $set: {
          status: input.status,
          reviewedBy: new Types.ObjectId(input.actorId),
          reviewedAt: now,
          ...(input.status === RefundStatus.REJECTED
            ? { processedAt: now }
            : {}),
        },
      },
      { returnDocument: "after", runValidators: true },
    ).exec();
    if (!doc) return null;
    if (input.status === RefundStatus.REJECTED)
      await AppointmentPaymentModel.updateOne(
        { _id: doc.paymentId, refundReservedAmountMinor: doc.amountMinor },
        {
          $set: {
            refundReservedAmountMinor: 0,
            refundReviewStatus: "NOT_REQUIRED",
          },
        },
      ).exec();
    return dto(doc);
  }

  async markProcessing(id: string): Promise<boolean> {
    const result = await RefundModel.updateOne(
      { _id: id, status: RefundStatus.APPROVED },
      { $set: { status: RefundStatus.PROCESSING } },
    ).exec();
    return result.modifiedCount === 1;
  }

  async claimForIssue(id: string, clinicId: string): Promise<boolean> {
    const result = await RefundModel.updateOne(
      {
        _id: id,
        clinicId: new Types.ObjectId(clinicId),
        status: RefundStatus.APPROVED,
      },
      { $set: { status: RefundStatus.PROCESSING } },
    ).exec();
    return result.modifiedCount === 1;
  }

  async reopenFailed(id: string, clinicId: string): Promise<boolean> {
    const result = await RefundModel.updateOne(
      {
        _id: id,
        clinicId: new Types.ObjectId(clinicId),
        status: RefundStatus.FAILED,
      },
      { $set: { status: RefundStatus.APPROVED, processedAt: null } },
    ).exec();
    return result.modifiedCount === 1;
  }

  async resetRetry(id: string, clinicId: string): Promise<void> {
    await RefundModel.updateOne(
      {
        _id: id,
        clinicId: new Types.ObjectId(clinicId),
        status: RefundStatus.APPROVED,
      },
      { $set: { status: RefundStatus.FAILED, processedAt: new Date() } },
    ).exec();
  }

  async recordProviderOutcome(input: {
    id: string;
    status: RefundStatus;
    providerRefundId?: string;
    failureCode?: string;
  }): Promise<RefundDTO | null> {
    let current = await RefundModel.findOne({
      _id: input.id,
      status: RefundStatus.PROCESSING,
    }).exec();
    if (!current) return null;
    if (
      input.providerRefundId &&
      current.providerRefundId &&
      input.providerRefundId !== current.providerRefundId
    )
      throw new ConflictError(
        "Provider refund reference does not match this operation",
      );
    if (input.providerRefundId && !current.providerRefundId) {
      const identified = await RefundModel.findOneAndUpdate(
        {
          _id: current._id,
          status: RefundStatus.PROCESSING,
          providerRefundId: null,
        },
        { $set: { providerRefundId: input.providerRefundId } },
        { returnDocument: "after" },
      ).exec();
      if (!identified)
        throw new ConflictError(
          "Refund changed while recording its provider reference",
        );
      current = identified;
    }
    if (input.status === RefundStatus.PROCESSING) {
      const pending = await RefundModel.findOneAndUpdate(
        {
          _id: current._id,
          status: RefundStatus.PROCESSING,
          providerRefundId: current.providerRefundId,
        },
        {
          $set: {
            ...(input.providerRefundId
              ? { providerRefundId: input.providerRefundId }
              : {}),
          },
        },
        { returnDocument: "after" },
      ).exec();
      return pending ? dto(pending) : null;
    }
    if (input.status === RefundStatus.SUCCEEDED) {
      const payment = await AppointmentPaymentModel.findById(
        current.paymentId,
      ).exec();
      if (!payment) throw new NotFoundError("Appointment payment");
      if (
        current.amountMinor === payment.amountMinor &&
        payment.status === PaymentStatus.SUCCEEDED &&
        payment.refundReservedAmountMinor === current.amountMinor
      ) {
        await AppointmentPaymentModel.updateOne(
          {
            _id: payment._id,
            status: PaymentStatus.SUCCEEDED,
            refundReservedAmountMinor: current.amountMinor,
          },
          {
            $set: {
              status: PaymentStatus.REFUNDED,
              refundReservedAmountMinor: 0,
              refundReviewStatus: "NOT_REQUIRED",
            },
          },
        ).exec();
      } else if (!(
        payment.status === PaymentStatus.REFUNDED &&
        payment.refundReservedAmountMinor === 0
      )) {
        throw new ConflictError(
          "Payment is not in a refundable reserved state",
        );
      }
    } else if (input.status === RefundStatus.FAILED) {
      await AppointmentPaymentModel.updateOne(
        {
          _id: current.paymentId,
          refundReservedAmountMinor: current.amountMinor,
        },
        {
          $set: {
            refundReservedAmountMinor: 0,
            refundReviewStatus: "PENDING_REVIEW",
          },
        },
      ).exec();
    }
    const doc = await RefundModel.findOneAndUpdate(
      {
        _id: current._id,
        status: RefundStatus.PROCESSING,
        providerRefundId: current.providerRefundId,
      },
      {
        $set: {
          status: input.status,
          ...(input.status === RefundStatus.SUCCEEDED ||
          input.status === RefundStatus.FAILED
            ? { processedAt: new Date() }
            : {}),
          ...(input.status === RefundStatus.SUCCEEDED &&
          current.destination === RefundDestinationValue.PATIENT_WALLET
            ? { walletCreditedAt: new Date() }
            : {}),
          ...(input.providerRefundId
            ? { providerRefundId: input.providerRefundId }
            : {}),
          ...(input.failureCode
            ? { failureCode: input.failureCode.slice(0, 200) }
            : {}),
        },
      },
      { returnDocument: "after", runValidators: true },
    ).exec();
    if (!doc) return await this.getById(current._id.toString());
    return dto(doc);
  }

  async recordWebhookOutcome(input: {
    providerRefundId: string;
    status: RefundStatus.SUCCEEDED | RefundStatus.FAILED;
    failureCode?: string;
  }): Promise<RefundDTO | null> {
    const record = await RefundModel.findOne({
      providerRefundId: input.providerRefundId,
      status: RefundStatus.PROCESSING,
    })
      .select({ _id: 1 })
      .lean()
      .exec();
    if (!record) return null;
    return this.recordProviderOutcome({
      id: record._id.toString(),
      status: input.status,
      providerRefundId: input.providerRefundId,
      ...(input.failureCode ? { failureCode: input.failureCode } : {}),
    });
  }
}
