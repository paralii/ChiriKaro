import { AppointmentStatus } from "@domain/enum/appointment-status.enum.ts";
import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { ICreateAppointmentPaymentOrderUseCase } from "@application/interfaces/use-cases/patient/ICreateAppointmentPaymentOrderUseCase.ts";
import type {
  CreatePaymentOrderInput,
  PaymentOrderDTO,
} from "@application/interfaces/use-cases/patient/appointment-payment.dto.ts";
import { ConflictError } from "@shared/errors/index.ts";
import { AppointmentPaymentSupportService } from "@application/services/appointment-payment-support.service.ts";

export class CreateAppointmentPaymentOrderUseCase implements ICreateAppointmentPaymentOrderUseCase {
  constructor(
    private readonly gateway: IPaymentGateway,
    private readonly support: AppointmentPaymentSupportService,
  ) {}

  async execute(input: CreatePaymentOrderInput): Promise<PaymentOrderDTO> {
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
    let payment = await AppointmentPaymentModel.findOne({
      appointmentId: appointment._id,
    }).exec();
    if (payment?.providerOrderId)
      return this.support.orderDTO(
        appointment._id.toString(),
        payment.providerOrderId,
        payment.amountMinor,
        payment.currency,
        payment.status,
      );
    if (payment)
      throw new ConflictError("Payment order creation is already in progress");
    try {
      payment = await AppointmentPaymentModel.create({
        appointmentId: appointment._id,
        patientUserId: appointment.patientUserId,
        amountMinor: appointment.feeAmountMinor,
        currency: appointment.feeCurrency,
        status: PaymentStatus.PENDING,
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      const existing = await AppointmentPaymentModel.findOne({
        appointmentId: appointment._id,
      }).exec();
      if (existing?.providerOrderId)
        return this.support.orderDTO(
          appointment._id.toString(),
          existing.providerOrderId,
          existing.amountMinor,
          existing.currency,
          existing.status,
        );
      throw new ConflictError("Payment order creation is already in progress");
    }
    try {
      const order = await this.gateway.createOrder(
        payment.amountMinor,
        payment.currency,
        appointment._id.toString(),
      );
      payment.providerOrderId = order.id;
      await payment.save();
      return this.support.orderDTO(
        appointment._id.toString(),
        order.id,
        payment.amountMinor,
        payment.currency,
        payment.status,
      );
    } catch (error) {
      await AppointmentPaymentModel.deleteOne({
        _id: payment._id,
        providerOrderId: null,
      }).exec();
      throw error;
    }
  }
}
