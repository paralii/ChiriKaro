import { AppointmentStatus } from "@domain/enum/appointment-status.enum.ts";
import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { IConfirmTestAppointmentPaymentUseCase } from "@application/interfaces/use-cases/patient/IConfirmTestAppointmentPaymentUseCase.ts";
import type {
  CreatePaymentOrderInput,
  PaymentStatusDTO,
} from "@application/interfaces/use-cases/patient/appointment-payment.dto.ts";
import { BadRequestError, ConflictError } from "@shared/errors/index.ts";
import { AppointmentPaymentSupportService } from "@application/services/appointment-payment-support.service.ts";

export class ConfirmTestAppointmentPaymentUseCase implements IConfirmTestAppointmentPaymentUseCase {
  constructor(
    private readonly gateway: IPaymentGateway,
    private readonly support: AppointmentPaymentSupportService,
  ) {}

  async execute(input: CreatePaymentOrderInput): Promise<PaymentStatusDTO> {
    if (this.gateway.getMode() !== "MOCK")
      throw new BadRequestError("Test payments are not enabled");
    const { appointment } = await this.support.loadOwnedAppointment(
      input.appointmentId,
      input.patientUserId,
    );
    if (
      appointment.status !== AppointmentStatus.PENDING_PAYMENT ||
      appointment.holdExpiresAt <= new Date()
    )
      throw new ConflictError(
        "The appointment payment hold has expired or is no longer payable",
      );
    const payment = await AppointmentPaymentModel.findOne({
      appointmentId: appointment._id,
      patientUserId: appointment.patientUserId,
    }).exec();
    if (!payment?.providerOrderId?.startsWith("test_order_"))
      throw new ConflictError(
        "A test payment order was not created for this appointment",
      );
    await this.support.recordCaptured(
      payment,
      appointment,
      `test_payment_${appointment._id.toString()}`,
    );
    const updatedPayment = await AppointmentPaymentModel.findOne({
      appointmentId: appointment._id,
      patientUserId: appointment.patientUserId,
    }).exec();
    const { appointment: updatedAppointment } =
      await this.support.loadOwnedAppointment(
        appointment._id.toString(),
        input.patientUserId,
      );
    return this.support.statusDTO(
      appointment._id.toString(),
      updatedPayment?.status ?? PaymentStatus.PENDING,
      updatedAppointment.status,
      updatedPayment?.refundReviewStatus,
    );
  }
}
