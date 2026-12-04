import type {
  PaymentStatusDTO,
  VerifyAppointmentPaymentInput,
} from "@application/interfaces/use-cases/patient/appointment-payment.dto.ts";
export interface IVerifyAppointmentPaymentUseCase {
  execute(input: VerifyAppointmentPaymentInput): Promise<PaymentStatusDTO>;
}
