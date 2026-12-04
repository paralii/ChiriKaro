import { PaymentStatus } from "@domain/enum/payment-status.enum.ts";
import { AppointmentPaymentModel } from "@infrastructure/database/mongodb/models/AppointmentPaymentModel.ts";
import type { IPaymentGateway } from "@application/interfaces/services/IPaymentGateway.ts";
import type { IVerifyAppointmentPaymentUseCase } from "@application/interfaces/use-cases/patient/IVerifyAppointmentPaymentUseCase.ts";
import type {
  PaymentStatusDTO,
  VerifyAppointmentPaymentInput,
} from "@application/interfaces/use-cases/patient/appointment-payment.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";
import { AppointmentPaymentSupportService } from "@application/services/appointment-payment-support.service.ts";

export class VerifyAppointmentPaymentUseCase implements IVerifyAppointmentPaymentUseCase {
  constructor(
    private readonly gateway: IPaymentGateway,
    private readonly support: AppointmentPaymentSupportService,
  ) {}

  async execute(
    input: VerifyAppointmentPaymentInput,
  ): Promise<PaymentStatusDTO> {
    const { appointment } = await this.support.loadOwnedAppointment(
      input.appointmentId,
      input.patientUserId,
    );
    const payload = this.gateway.assertCheckoutPayload(
      input.orderId,
      input.paymentId,
      input.signature,
    );
    const record = await AppointmentPaymentModel.findOne({
      appointmentId: appointment._id,
      patientUserId: appointment.patientUserId,
    }).exec();
    if (!record || record.providerOrderId !== payload.orderId)
      throw new BadRequestError(
        "Payment order does not match this appointment",
      );
    if (record.status === PaymentStatus.SUCCEEDED)
      return this.support.statusDTO(
        appointment._id.toString(),
        record.status,
        appointment.status,
      );
    if (
      !this.gateway.verifyCheckoutSignature(
        payload.orderId,
        payload.paymentId,
        payload.signature,
      )
    )
      throw new BadRequestError("Payment signature is invalid");
    const providerPayment = await this.gateway.fetchPayment(payload.paymentId);
    if (
      providerPayment.order_id !== payload.orderId ||
      providerPayment.amount !== record.amountMinor ||
      providerPayment.currency !== record.currency
    )
      throw new BadRequestError(
        "Payment details do not match the server order",
      );
    if (providerPayment.status !== "captured" || !providerPayment.captured)
      return this.support.statusDTO(
        appointment._id.toString(),
        record.status,
        appointment.status,
      );
    await this.support.recordCaptured(record, appointment, payload.paymentId);
    const { appointment: refreshed } = await this.support.loadOwnedAppointment(
      appointment._id.toString(),
      input.patientUserId,
    );
    const updated = await AppointmentPaymentModel.findOne({
      appointmentId: refreshed._id,
      patientUserId: refreshed.patientUserId,
    }).exec();
    return this.support.statusDTO(
      refreshed._id.toString(),
      updated?.status ?? PaymentStatus.PENDING,
      refreshed.status,
      updated?.refundReviewStatus,
    );
  }
}
