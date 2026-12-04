import type {
  CreatePaymentOrderInput,
  PaymentStatusDTO,
} from "@application/interfaces/use-cases/patient/appointment-payment.dto.ts";
export interface IConfirmTestAppointmentPaymentUseCase {
  execute(input: CreatePaymentOrderInput): Promise<PaymentStatusDTO>;
}
