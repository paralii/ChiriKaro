import type {
  CreatePaymentOrderInput,
  PaymentOrderDTO,
} from "@application/interfaces/use-cases/patient/appointment-payment.dto.ts";
export interface ICreateAppointmentPaymentOrderUseCase {
  execute(input: CreatePaymentOrderInput): Promise<PaymentOrderDTO>;
}
