import { Types } from "mongoose";
import {
  AppointmentBookingIntentModel,
  type IAppointmentBookingIntentDocument,
} from "@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts";
import { BadRequestError, NotFoundError } from "@shared/errors/index.ts";

import type { IGetPatientBookingPaymentStatusUseCase } from "@application/interfaces/use-cases/patient/IGetPatientBookingPaymentStatusUseCase.ts";

export class GetPatientBookingPaymentStatusUseCase implements IGetPatientBookingPaymentStatusUseCase {
  constructor() {}

  async execute(intentId: string, patientUserId: string) {
    return this.statusDTO(await this.ownedIntent(intentId, patientUserId));
  }

  private async ownedIntent(id: string, patientUserId: string) {
    if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(patientUserId))
      throw new BadRequestError("Booking request identity is invalid");
    const intent = await AppointmentBookingIntentModel.findOne({
      _id: new Types.ObjectId(id),
      patientUserId: new Types.ObjectId(patientUserId),
    }).exec();
    if (!intent) throw new NotFoundError("Booking request");
    return intent;
  }

  private statusDTO(intent: IAppointmentBookingIntentDocument) {
    return {
      bookingIntentId: intent._id.toString(),
      paymentStatus: intent.status,
      appointmentStatus:
        intent.status === "SUCCEEDED" ? "CONFIRMED" : "NOT_CONFIRMED",
      appointmentId: intent.appointmentId?.toString() ?? null,
      reviewRequired: intent.status === "REVIEW",
      reviewReason: intent.reviewReason,
    };
  }
}
