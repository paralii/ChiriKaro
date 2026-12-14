import { Types } from "mongoose";
import { AppointmentStatus } from "@domain/enum/appointment-status.enum.ts";
import type { AppointmentRecord } from "@domain/entities/booking-workflow.entity.ts";
import type {
  IAppointmentRepository,
  AppointmentSlotReservation,
} from "@application/interfaces/repositories/IAppointmentRepository.ts";
import {
  AppointmentModel,
  type IAppointmentDocument,
} from "@infrastructure/database/mongodb/models/AppointmentModel.ts";
import { AppointmentDayAllocationModel } from "@infrastructure/database/mongodb/models/AppointmentDayAllocationModel.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";

export class AppointmentRepository implements IAppointmentRepository {
  async hasSuccessfulPayment(
    appointmentId: string,
    patientUserId: string,
  ): Promise<boolean> {
    const payment = await AppointmentPaymentModel.exists({
      appointmentId: new Types.ObjectId(appointmentId),
      patientUserId: new Types.ObjectId(patientUserId),
      status: PaymentStatus.SUCCEEDED,
    }).exec();
    return Boolean(payment);
  }
  async findByIdempotencyKey(
    patientUserId: string,
    idempotencyKey: string,
  ): Promise<AppointmentRecord | null> {
    const doc = await AppointmentModel.findOne({
      patientUserId: new Types.ObjectId(patientUserId),
      idempotencyKey,
    }).exec();
    return doc ? this.toDomain(doc) : null;
  }

  async reserveSlot(reservation: AppointmentSlotReservation): Promise<boolean> {
    const allocationId = this.allocationId(
      reservation.clinicId,
      reservation.doctorUserId,
      reservation.localDate,
    );
    try {
      await AppointmentDayAllocationModel.updateOne(
        { _id: allocationId },
        { $setOnInsert: { reservations: [] } },
        { upsert: true },
      ).exec();
    } catch (error) {
      if (!this.isDuplicateKey(error)) throw error;
    }

    const now = new Date();
    const conflictingAppointment = await AppointmentModel.exists({
      clinicId: new Types.ObjectId(reservation.clinicId),
      doctorUserId: new Types.ObjectId(reservation.doctorUserId),
      localDate: reservation.localDate,
      _id: { $ne: new Types.ObjectId(reservation.appointmentId) },
      startsAt: { $lt: reservation.endsAt },
      endsAt: { $gt: reservation.startsAt },
      $or: [
        { status: AppointmentStatus.CONFIRMED },
        {
          status: AppointmentStatus.PENDING_PAYMENT,
          holdExpiresAt: { $gt: now },
        },
      ],
    }).exec();
    if (conflictingAppointment) return false;

    await this.releaseStaleReservations(allocationId, now);

    try {
      const updated = await AppointmentDayAllocationModel.findOneAndUpdate(
        {
          _id: allocationId,
          reservations: {
            $not: {
              $elemMatch: {
                startsAt: { $lt: reservation.endsAt },
                endsAt: { $gt: reservation.startsAt },
                $or: [
                  { status: "CONFIRMED" },
                  { status: "PENDING_PAYMENT", holdExpiresAt: { $gt: now } },
                ],
              },
            },
          },
        },
        {
          $push: {
            reservations: {
              appointmentId: new Types.ObjectId(reservation.appointmentId),
              patientUserId: new Types.ObjectId(reservation.patientUserId),
              startsAt: reservation.startsAt,
              endsAt: reservation.endsAt,
              holdExpiresAt: reservation.holdExpiresAt,
              status: reservation.status ?? "PENDING_PAYMENT",
            },
          },
        },
        { returnDocument: "after" },
      ).exec();
      return updated !== null;
    } catch (error) {
      if (this.isDuplicateKey(error)) return false;
      throw error;
    }
  }

  async releaseSlot(reservation: AppointmentSlotReservation): Promise<void> {
    const allocationId = this.allocationId(
      reservation.clinicId,
      reservation.doctorUserId,
      reservation.localDate,
    );
    await AppointmentDayAllocationModel.updateOne(
      {
        _id: allocationId,
        reservations: {
          $elemMatch: {
            appointmentId: new Types.ObjectId(reservation.appointmentId),
            startsAt: reservation.startsAt,
          },
        },
      },
      { $set: { "reservations.$.status": "RELEASED" } },
    ).exec();
  }

  async cancelOwned(
    appointmentId: string,
    patientUserId: string,
    now: Date,
    cutoff: Date,
    reason: string,
    outcome: "AUTO_APPROVED" | "PENDING_REVIEW",
    refundAmountMinor: number,
    allowStartedCheckedIn = false,
  ): Promise<AppointmentRecord | null> {
    const ids = {
      _id: new Types.ObjectId(appointmentId),
      patientUserId: new Types.ObjectId(patientUserId),
    };
    const current = await AppointmentModel.findOne(ids).exec();
    if (!current) return null;
    const doc = await AppointmentModel.findOneAndUpdate(
      {
        ...ids,
        startsAt: {
          $eq: current.startsAt,
          ...(!allowStartedCheckedIn ? { $gt: now } : {}),
        },
        status: current.status,
        ...(current.status === AppointmentStatus.PENDING_PAYMENT
          ? { holdExpiresAt: { $gt: now } }
          : {}),
        "cancellationRequest.status": { $in: [null, "REJECTED"] },
      },
      {
        $set: {
          ...(outcome === "AUTO_APPROVED"
            ? { status: AppointmentStatus.CANCELLED }
            : {}),
          cancellationRequest: {
            status: outcome,
            reason,
            requestedAt: now,
            reviewedBy: null,
            reviewedAt: outcome === "AUTO_APPROVED" ? now : null,
            reviewReason: null,
            refundAmountMinor,
          },
        },
        ...(outcome === "AUTO_APPROVED"
          ? {
              $push: {
                changeHistory: {
                  type: "CANCELLED",
                  previousLocalDate: current.localDate,
                  previousStartsAt: current.startsAt,
                  previousEndsAt: current.endsAt,
                  previousLocalStartTime: current.localStartTime,
                  previousLocalEndTime: current.localEndTime,
                  changedAt: now,
                },
              },
            }
          : {}),
      },
      { returnDocument: "after" },
    ).exec();
    return doc ? this.toDomain(doc) : null;
  }

  async listPendingCancellations(clinicId: string) {
    const docs = await AppointmentModel.find({
      clinicId: new Types.ObjectId(clinicId),
      "cancellationRequest.status": "PENDING_REVIEW",
    })
      .sort({ "cancellationRequest.requestedAt": 1, _id: 1 })
      .limit(100)
      .exec();
    return docs.map((doc) => ({
      appointmentId: doc._id.toString(),
      patientId: doc.patientUserId.toString(),
      clinicId: doc.clinicId.toString(),
      clinicName: doc.clinicNameSnapshot,
      doctorName: doc.doctorNameSnapshot,
      startsAt: doc.startsAt,
      localDate: doc.localDate,
      localStartTime: doc.localStartTime,
      amountMinor: doc.cancellationRequest?.refundAmountMinor ?? 0,
      currency: doc.feeCurrency,
      reason: doc.cancellationRequest?.reason ?? "",
      requestedAt: doc.cancellationRequest?.requestedAt ?? doc.createdAt,
      status: doc.cancellationRequest?.status ?? "PENDING_REVIEW",
    }));
  }

  async reviewCancellation(input: {
    appointmentId: string;
    clinicId: string;
    actorId: string;
    status: "APPROVED" | "REJECTED";
    reason?: string;
  }) {
    const ids = {
      _id: new Types.ObjectId(input.appointmentId),
      clinicId: new Types.ObjectId(input.clinicId),
    };
    const current = await AppointmentModel.findOne({
      ...ids,
      status: AppointmentStatus.CONFIRMED,
      "cancellationRequest.status": "PENDING_REVIEW",
    }).exec();
    if (!current) {
      const existing = await AppointmentModel.findOne(ids).exec();
      return existing ? this.toDomain(existing) : null;
    }
    const doc = await AppointmentModel.findOneAndUpdate(
      {
        ...ids,
        status: AppointmentStatus.CONFIRMED,
        "cancellationRequest.status": "PENDING_REVIEW",
      },
      {
        $set: {
          ...(input.status === "APPROVED"
            ? { status: AppointmentStatus.CANCELLED }
            : {}),
          "cancellationRequest.status": input.status,
          "cancellationRequest.reviewedBy": new Types.ObjectId(input.actorId),
          "cancellationRequest.reviewedAt": new Date(),
          "cancellationRequest.reviewReason": input.reason ?? null,
        },
        ...(input.status === "APPROVED"
          ? {
              $push: {
                changeHistory: {
                  type: "CANCELLED",
                  previousLocalDate: current.localDate,
                  previousStartsAt: current.startsAt,
                  previousEndsAt: current.endsAt,
                  previousLocalStartTime: current.localStartTime,
                  previousLocalEndTime: current.localEndTime,
                  changedAt: new Date(),
                },
              },
            }
          : {}),
      },
      { returnDocument: "after" },
    ).exec();
    if (doc) return this.toDomain(doc);
    const latest = await AppointmentModel.findOne(ids).exec();
    return latest ? this.toDomain(latest) : null;
  }

  async rescheduleOwned(
    appointmentId: string,
    patientUserId: string,
    now: Date,
    cutoff: Date,
    slot: AppointmentRecord["slot"],
  ): Promise<AppointmentRecord | null> {
    const ids = {
      _id: new Types.ObjectId(appointmentId),
      patientUserId: new Types.ObjectId(patientUserId),
    };
    const current = await AppointmentModel.findOne(ids).exec();
    if (!current) return null;
    const doc = await AppointmentModel.findOneAndUpdate(
      {
        ...ids,
        startsAt: { $eq: current.startsAt, $gt: cutoff },
        status: {
          $in: [AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING_PAYMENT],
        },
        $or: [
          {
            status: AppointmentStatus.CONFIRMED,
            $or: [
              { rescheduleCount: { $lt: 1 } },
              { rescheduleCount: { $exists: false } },
            ],
          },
          {
            status: AppointmentStatus.PENDING_PAYMENT,
            holdExpiresAt: { $gt: now },
            $or: [
              { rescheduleCount: { $lt: 1 } },
              { rescheduleCount: { $exists: false } },
            ],
          },
        ],
      },
      {
        $set: {
          localDate: slot.localDate,
          timeZone: slot.timezone,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          localStartTime: slot.localStartTime,
          localEndTime: slot.localEndTime,
          rescheduleCount: (current.rescheduleCount ?? 0) + 1,
        },
        $push: {
          changeHistory: {
            type: "RESCHEDULED",
            previousLocalDate: current.localDate,
            previousStartsAt: current.startsAt,
            previousEndsAt: current.endsAt,
            previousLocalStartTime: current.localStartTime,
            previousLocalEndTime: current.localEndTime,
            changedAt: now,
          },
        },
      },
      { returnDocument: "after" },
    ).exec();
    return doc ? this.toDomain(doc) : null;
  }

  async create(appointment: AppointmentRecord): Promise<AppointmentRecord> {
    const doc = await AppointmentModel.create({
      _id: new Types.ObjectId(appointment.id),
      patientUserId: new Types.ObjectId(appointment.patientUserId),
      clinicId: new Types.ObjectId(appointment.clinicId),
      doctorUserId: new Types.ObjectId(appointment.doctorUserId),
      clinicNameSnapshot: appointment.clinicNameSnapshot,
      doctorNameSnapshot: appointment.doctorNameSnapshot,
      localDate: appointment.slot.localDate,
      timeZone: appointment.slot.timezone,
      startsAt: appointment.slot.startsAt,
      endsAt: appointment.slot.endsAt,
      localStartTime: appointment.slot.localStartTime,
      localEndTime: appointment.slot.localEndTime,
      feeAmountMinor: appointment.feeSnapshot.amountMinor,
      feeCurrency: appointment.feeSnapshot.currency,
      status: appointment.status,
      idempotencyKey: appointment.idempotencyKey,
      requestFingerprint: appointment.requestFingerprint,
      holdExpiresAt: appointment.holdExpiresAt,
    });
    return this.toDomain(doc);
  }

  async findActiveOverlaps(
    clinicId: string,
    doctorUserId: string,
    localDate: string,
    startsAt: Date,
    endsAt: Date,
    now: Date,
  ): Promise<Array<{ startsAt: Date; endsAt: Date }>> {
    const records = await AppointmentModel.find({
      clinicId: new Types.ObjectId(clinicId),
      doctorUserId: new Types.ObjectId(doctorUserId),
      localDate,
      startsAt: { $lt: endsAt },
      endsAt: { $gt: startsAt },
      $or: [
        { status: AppointmentStatus.CONFIRMED },
        {
          status: AppointmentStatus.PENDING_PAYMENT,
          holdExpiresAt: { $gt: now },
        },
      ],
    })
      .select({ startsAt: 1, endsAt: 1, _id: 0 })
      .exec();
    const allocation = await AppointmentDayAllocationModel.findById(
      this.allocationId(clinicId, doctorUserId, localDate),
    ).exec();
    const activeReservations =
      allocation?.reservations
        .filter(
          (reservation) =>
            reservation.startsAt < endsAt &&
            reservation.endsAt > startsAt &&
            (reservation.status === "CONFIRMED" ||
              (reservation.status === "PENDING_PAYMENT" &&
                reservation.holdExpiresAt > now)),
        )
        .map(({ startsAt: start, endsAt: end }) => ({
          startsAt: start,
          endsAt: end,
        })) ?? [];
    return [
      ...records.map(({ startsAt: start, endsAt: end }) => ({
        startsAt: start,
        endsAt: end,
      })),
      ...activeReservations,
    ];
  }

  async findForPatient(patientUserId: string): Promise<AppointmentRecord[]> {
    const docs = await AppointmentModel.find({
      patientUserId: new Types.ObjectId(patientUserId),
      status: {
        $in: [
          AppointmentStatus.CONFIRMED,
          AppointmentStatus.CANCELLED,
          AppointmentStatus.COMPLETED,
          AppointmentStatus.PENDING_PAYMENT,
        ],
      },
    })
      .sort({ startsAt: -1, _id: -1 })
      .exec();
    return docs.map((doc) => this.toDomain(doc));
  }

  async findOwnedById(
    appointmentId: string,
    patientUserId: string,
  ): Promise<AppointmentRecord | null> {
    if (!Types.ObjectId.isValid(appointmentId)) return null;
    const doc = await AppointmentModel.findOne({
      _id: new Types.ObjectId(appointmentId),
      patientUserId: new Types.ObjectId(patientUserId),
    }).exec();
    return doc ? this.toDomain(doc) : null;
  }

  async findConfirmedForQueue(
    appointmentId: string,
    clinicId: string,
  ): Promise<AppointmentRecord | null> {
    if (
      !Types.ObjectId.isValid(appointmentId) ||
      !Types.ObjectId.isValid(clinicId)
    )
      return null;
    const doc = await AppointmentModel.findOne({
      _id: new Types.ObjectId(appointmentId),
      clinicId: new Types.ObjectId(clinicId),
      status: AppointmentStatus.CONFIRMED,
    }).exec();
    return doc ? this.toDomain(doc) : null;
  }

  async findConfirmedForClinicDate(
    clinicId: string,
    localDate: string,
  ): Promise<AppointmentRecord[]> {
    if (
      !Types.ObjectId.isValid(clinicId) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(localDate)
    )
      return [];
    const docs = await AppointmentModel.find({
      clinicId: new Types.ObjectId(clinicId),
      localDate,
      status: AppointmentStatus.CONFIRMED,
    })
      .sort({ startsAt: 1, _id: 1 })
      .exec();
    return docs.map((doc) => this.toDomain(doc));
  }

  async completeForConsultation(
    appointmentId: string,
    clinicId: string,
    completedAt: Date,
  ): Promise<void> {
    if (!Types.ObjectId.isValid(appointmentId) || !Types.ObjectId.isValid(clinicId)) return;
    const appointmentObjectId = new Types.ObjectId(appointmentId);
    const clinicObjectId = new Types.ObjectId(clinicId);
    const appointment = await AppointmentModel.findOneAndUpdate(
      { _id: appointmentObjectId, clinicId: clinicObjectId, status: AppointmentStatus.CONFIRMED },
      { $set: { status: AppointmentStatus.COMPLETED, updatedAt: completedAt } },
      { returnDocument: "after" },
    ).exec();
    if (!appointment) return;
    const allocationId = this.allocationId(
      appointment.clinicId.toString(),
      appointment.doctorUserId.toString(),
      appointment.localDate,
    );
    await AppointmentDayAllocationModel.updateOne(
      {
        _id: allocationId,
        reservations: { $elemMatch: { appointmentId: appointmentObjectId } },
      },
      { $set: { "reservations.$.status": "RELEASED" } },
    ).exec();
  }

  private allocationId(
    clinicId: string,
    doctorUserId: string,
    localDate: string,
  ): string {
    return `${clinicId}:${doctorUserId}:${localDate}`;
  }

  private async releaseStaleReservations(
    allocationId: string,
    now: Date,
  ): Promise<void> {
    const allocation =
      await AppointmentDayAllocationModel.findById(allocationId).exec();
    if (!allocation) return;
    const activeReservations = allocation.reservations.filter(
      (reservation) => reservation.status !== "RELEASED",
    );
    if (!activeReservations.length) return;

    const appointments = await AppointmentModel.find({
      _id: {
        $in: activeReservations.map((reservation) => reservation.appointmentId),
      },
    })
      .select({ status: 1, startsAt: 1, endsAt: 1, holdExpiresAt: 1 })
      .exec();
    const appointmentById = new Map(
      appointments.map((appointment) => [
        appointment._id.toString(),
        appointment,
      ]),
    );

    for (const reservation of activeReservations) {
      const appointment = appointmentById.get(
        reservation.appointmentId.toString(),
      );
      const stale = appointment
        ? appointment.status === AppointmentStatus.CANCELLED ||
          appointment.status === AppointmentStatus.COMPLETED ||
          (appointment.status === AppointmentStatus.PENDING_PAYMENT &&
            appointment.holdExpiresAt <= now) ||
          appointment.startsAt.getTime() !== reservation.startsAt.getTime() ||
          appointment.endsAt.getTime() !== reservation.endsAt.getTime()
        : reservation.status === "PENDING_PAYMENT" &&
          reservation.holdExpiresAt <= now;
      if (!stale) continue;

      await AppointmentDayAllocationModel.updateOne(
        {
          _id: allocationId,
          reservations: {
            $elemMatch: {
              appointmentId: reservation.appointmentId,
              startsAt: reservation.startsAt,
              status: reservation.status,
            },
          },
        },
        { $set: { "reservations.$.status": "RELEASED" } },
      ).exec();
    }
  }

  private isDuplicateKey(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    );
  }

  private toDomain(doc: IAppointmentDocument): AppointmentRecord {
    return {
      id: doc._id.toString(),
      patientUserId: doc.patientUserId.toString(),
      clinicId: doc.clinicId.toString(),
      doctorUserId: doc.doctorUserId.toString(),
      clinicNameSnapshot: doc.clinicNameSnapshot,
      doctorNameSnapshot: doc.doctorNameSnapshot,
      slot: {
        clinicId: doc.clinicId.toString(),
        doctorUserId: doc.doctorUserId.toString(),
        localDate: doc.localDate,
        timezone: doc.timeZone,
        startsAt: doc.startsAt,
        endsAt: doc.endsAt,
        localStartTime: doc.localStartTime,
        localEndTime: doc.localEndTime,
      },
      feeSnapshot: {
        amountMinor: doc.feeAmountMinor,
        currency: doc.feeCurrency,
      },
      status: doc.status,
      idempotencyKey: doc.idempotencyKey,
      requestFingerprint: doc.requestFingerprint,
      holdExpiresAt: doc.holdExpiresAt,
      rescheduleCount: doc.rescheduleCount ?? 0,
      changeHistory: doc.changeHistory ?? [],
      cancellationRequest: doc.cancellationRequest
        ? {
            status: doc.cancellationRequest.status,
            reason: doc.cancellationRequest.reason,
            requestedAt: doc.cancellationRequest.requestedAt,
            reviewedBy: doc.cancellationRequest.reviewedBy?.toString() ?? null,
            reviewedAt: doc.cancellationRequest.reviewedAt,
            reviewReason: doc.cancellationRequest.reviewReason,
            refundAmountMinor: doc.cancellationRequest.refundAmountMinor,
          }
        : null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }
}
