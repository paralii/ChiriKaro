import type { AppointmentDTO } from "@application/dto/patient/appointment.dto.ts";
export interface ICancelPatientAppointmentUseCase {
  execute(
    appointmentId: string,
    patientUserId: string,
    reason: string,
  ): Promise<AppointmentDTO>;
}
