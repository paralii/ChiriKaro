import type { PaymentStatusDTO } from "@application/interfaces/use-cases/patient/appointment-payment.dto.ts";
export interface IGetAppointmentPaymentStatusUseCase {
  execute(
    appointmentId: string,
    patientUserId: string,
  ): Promise<PaymentStatusDTO>;
}
