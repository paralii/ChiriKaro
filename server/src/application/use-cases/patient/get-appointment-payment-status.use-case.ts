import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
import type { IGetAppointmentPaymentStatusUseCase } from "@application/interfaces/use-cases/patient/IGetAppointmentPaymentStatusUseCase.ts";
import type { PaymentStatusDTO } from "@application/interfaces/use-cases/patient/appointment-payment.dto.ts";
import { AppointmentPaymentSupportService } from "@application/services/appointment-payment-support.service.ts";

export class GetAppointmentPaymentStatusUseCase implements IGetAppointmentPaymentStatusUseCase {
  constructor(private readonly support: AppointmentPaymentSupportService) {}

  async execute(
    appointmentId: string,
    patientUserId: string,
  ): Promise<PaymentStatusDTO> {
    const { appointment } = await this.support.loadOwnedAppointment(
      appointmentId,
      patientUserId,
    );
    const payment = await AppointmentPaymentModel.findOne({
      appointmentId: appointment._id,
      patientUserId: appointment.patientUserId,
    }).exec();
    return this.support.statusDTO(
      appointment._id.toString(),
      payment?.status ?? PaymentStatus.PENDING,
      appointment.status,
      payment?.refundReviewStatus,
    );
  }
}
