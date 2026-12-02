import { Types } from "mongoose";
import type { RefundDTO, RefundFilters, RefundPageDTO } from "@application/dto/billing/financial-contracts.dto.ts";
import type { IRefundRepository } from "@application/interfaces/repositories/IRefundRepository.ts";
import { RefundStatus } from "@domain/enum/refund-status.enum.ts";
import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import { AppointmentStatus } from "@domain/enum/appointment-status.enum.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
import { AppointmentModel } from "@infrastructure/database/mongodb/models/AppointmentModel.ts";
import { RefundModel, type IRefundDocument } from "@infrastructure/database/mongodb/models/RefundModel.ts";
import { ConflictError, NotFoundError } from "@shared/errors/index.ts";

const dto = (d: IRefundDocument): RefundDTO => ({
  refundId: d._id.toString(), paymentId: d.paymentId.toString(), appointmentId: d.appointmentId.toString(), patientId: d.patientUserId.toString(),
  amountMinor: d.amountMinor, currency: d.currency, status: d.status, reason: d.reason, providerRefundId: d.providerRefundId,
  requestedAt: d.createdAt.toISOString(), reviewedAt: d.reviewedAt?.toISOString() ?? null, processedAt: d.processedAt?.toISOString() ?? null,
});

export class RefundRepository implements IRefundRepository {
  async list(filters: RefundFilters): Promise<RefundPageDTO> {
    const query: Record<string, unknown> = { ...(filters.status ? { status: filters.status } : {}), ...(filters.patientId ? { patientUserId: new Types.ObjectId(filters.patientId) } : {}) };
    if (filters.clinicId) {
      const appointments = await AppointmentModel.find({ clinicId: new Types.ObjectId(filters.clinicId) }).distinct("_id").exec();
      query.appointmentId = { $in: appointments };
    }
    const [docs, totalItems] = await Promise.all([
      RefundModel.find(query).sort({ createdAt: -1, _id: -1 }).skip((filters.page - 1) * filters.limit).limit(filters.limit).exec(),
      RefundModel.countDocuments(query).exec(),
    ]);
    return { items: docs.map(dto), page: filters.page, limit: filters.limit, totalItems, totalPages: Math.ceil(totalItems / filters.limit) };
  }

  async getById(id: string, scope: { patientId?: string; clinicId?: string } = {}): Promise<RefundDTO | null> {
    const doc = await RefundModel.findOne({ _id: new Types.ObjectId(id), ...(scope.patientId ? { patientUserId: new Types.ObjectId(scope.patientId) } : {}) }).exec();
    if (!doc) return null;
    if (scope.clinicId) {
      const appointment = await AppointmentModel.findOne({ _id: doc.appointmentId, clinicId: new Types.ObjectId(scope.clinicId) }).select({ _id: 1 }).lean().exec();
      if (!appointment) return null;
    }
    return dto(doc);
  }

  async request(input: { appointmentId: string; patientId: string; idempotencyKey: string; reason: string }): Promise<RefundDTO> {
    const prior = await RefundModel.findOne({ patientUserId: input.patientId, idempotencyKey: input.idempotencyKey }).exec();
    if (prior) {
      if (prior.appointmentId.toString() !== input.appointmentId) throw new ConflictError("Idempotency key was already used for another refund");
      return dto(prior);
    }
    const appointment = await AppointmentModel.findOne({ _id: input.appointmentId, patientUserId: input.patientId }).select({ status: 1 }).lean().exec();
    if (!appointment) throw new NotFoundError("Appointment");
    if (appointment.status !== AppointmentStatus.CANCELLED) throw new ConflictError("Refund requests are available only for cancelled appointments");
    const payment = await AppointmentPaymentModel.findOne({ appointmentId: input.appointmentId, patientUserId: input.patientId, status: PaymentStatus.SUCCEEDED }).exec();
    if (!payment || !payment.providerPaymentId) throw new ConflictError("A captured provider payment is required for a refund");
    if (payment.activeSettlementId || payment.completedSettlementId) throw new ConflictError("A payment allocated to a settlement cannot be refunded");
    const successful = await RefundModel.aggregate<{ total: number }>([
      { $match: { paymentId: payment._id, status: RefundStatus.SUCCEEDED } }, { $group: { _id: null, total: { $sum: "$amountMinor" } } },
    ]).exec();
    const amount = payment.amountMinor - (successful[0]?.total ?? 0);
    if (amount < 1 || payment.refundReservedAmountMinor > 0) throw new ConflictError("This payment already has an active or completed refund");
    const reservation = await AppointmentPaymentModel.findOneAndUpdate(
      { _id: payment._id, status: PaymentStatus.SUCCEEDED, refundReservedAmountMinor: 0, activeSettlementId: null, completedSettlementId: null },
      { $set: { refundReservedAmountMinor: amount, refundReviewStatus: "PENDING_REVIEW" } }, { returnDocument: "after" },
    ).exec();
    if (!reservation) throw new ConflictError("Payment was updated by another financial operation");
    try {
      const created = await RefundModel.create({ paymentId: payment._id, appointmentId: payment.appointmentId, patientUserId: payment.patientUserId, amountMinor: amount, currency: "INR", status: RefundStatus.PENDING_REVIEW, reason: input.reason, idempotencyKey: input.idempotencyKey, requestedBy: new Types.ObjectId(input.patientId) });
      return dto(created);
    } catch (error) {
      await AppointmentPaymentModel.updateOne({ _id: payment._id, refundReservedAmountMinor: amount }, { $set: { refundReservedAmountMinor: 0 } }).exec();
      if ((error as { code?: number }).code === 11000) {
        const duplicate = await RefundModel.findOne({ patientUserId: input.patientId, idempotencyKey: input.idempotencyKey }).exec();
        if (duplicate) return dto(duplicate);
      }
      throw error;
    }
  }

  async review(input: { id: string; actorId: string; clinicId: string; status: RefundStatus.REJECTED | RefundStatus.APPROVED }): Promise<RefundDTO | null> {
    const now = new Date();
    const appointmentIds = await AppointmentModel.find({ clinicId: new Types.ObjectId(input.clinicId) }).distinct("_id").exec();
    const doc = await RefundModel.findOneAndUpdate({ _id: input.id, appointmentId: { $in: appointmentIds }, status: RefundStatus.PENDING_REVIEW }, { $set: { status: input.status, reviewedBy: new Types.ObjectId(input.actorId), reviewedAt: now, ...(input.status === RefundStatus.REJECTED ? { processedAt: now } : {}) } }, { returnDocument: "after", runValidators: true }).exec();
    if (!doc) return null;
    if (input.status === RefundStatus.REJECTED) await AppointmentPaymentModel.updateOne({ _id: doc.paymentId, refundReservedAmountMinor: doc.amountMinor }, { $set: { refundReservedAmountMinor: 0, refundReviewStatus: "NOT_REQUIRED" } }).exec();
    return dto(doc);
  }

  async markProcessing(id: string): Promise<boolean> {
    const result = await RefundModel.updateOne({ _id: id, status: RefundStatus.APPROVED }, { $set: { status: RefundStatus.PROCESSING } }).exec();
    return result.modifiedCount === 1;
  }

  async claimForIssue(id: string, clinicId: string): Promise<boolean> {
    const appointments = await AppointmentModel.find({ clinicId: new Types.ObjectId(clinicId) }).distinct("_id").exec();
    const result = await RefundModel.updateOne({ _id: id, appointmentId: { $in: appointments }, status: RefundStatus.APPROVED }, { $set: { status: RefundStatus.PROCESSING } }).exec();
    return result.modifiedCount === 1;
  }

  async recordProviderOutcome(input: { id: string; status: RefundStatus; providerRefundId?: string; failureCode?: string }): Promise<RefundDTO | null> {
    const doc = await RefundModel.findOneAndUpdate(
      { _id: input.id, status: RefundStatus.PROCESSING, ...(input.status === RefundStatus.SUCCEEDED ? { providerRefundId: null } : {}) },
      { $set: { status: input.status, processedAt: new Date(), ...(input.providerRefundId ? { providerRefundId: input.providerRefundId } : {}), ...(input.failureCode ? { failureCode: input.failureCode.slice(0, 200) } : {}) } },
      { returnDocument: "after", runValidators: true },
    ).exec();
    if (!doc) return null;
    if (input.status === RefundStatus.SUCCEEDED) {
      const payment = await AppointmentPaymentModel.findById(doc.paymentId).exec();
      const priorSucceeded = await RefundModel.countDocuments({ paymentId: doc.paymentId, status: RefundStatus.SUCCEEDED, _id: { $ne: doc._id } }).exec();
      if (payment && payment.refundReservedAmountMinor === doc.amountMinor) {
        const full = priorSucceeded === 0 && doc.amountMinor === payment.amountMinor;
        await AppointmentPaymentModel.updateOne({ _id: doc.paymentId, refundReservedAmountMinor: doc.amountMinor }, { $set: { refundReservedAmountMinor: 0, refundReviewStatus: "NOT_REQUIRED", ...(full ? { status: PaymentStatus.REFUNDED } : {}) } }).exec();
      }
    } else if (input.status === RefundStatus.FAILED) {
      await AppointmentPaymentModel.updateOne({ _id: doc.paymentId, refundReservedAmountMinor: doc.amountMinor }, { $set: { refundReservedAmountMinor: 0, refundReviewStatus: "PENDING_REVIEW" } }).exec();
    }
    return dto(doc);
  }

  async recordWebhookOutcome(input: { providerRefundId: string; status: RefundStatus.SUCCEEDED | RefundStatus.FAILED; failureCode?: string }): Promise<void> {
    const record = await RefundModel.findOne({ providerRefundId: input.providerRefundId, status: RefundStatus.PROCESSING }).select({ _id: 1 }).lean().exec();
    if (!record) return;
    await this.recordProviderOutcome({ id: record._id.toString(), status: input.status, providerRefundId: input.providerRefundId, ...(input.failureCode ? { failureCode: input.failureCode } : {}) });
  }
}
