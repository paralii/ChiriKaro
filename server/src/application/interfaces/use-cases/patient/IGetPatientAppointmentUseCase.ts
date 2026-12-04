import type { AppointmentDTO } from "@application/dto/patient/appointment.dto.ts";
export interface IGetPatientAppointmentUseCase {
  execute(
    appointmentId: string,
    patientUserId: string,
  ): Promise<AppointmentDTO>;
}
