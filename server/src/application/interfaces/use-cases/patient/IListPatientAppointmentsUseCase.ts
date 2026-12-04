import type { AppointmentDTO } from "@application/dto/patient/appointment.dto.ts";
export interface IListPatientAppointmentsUseCase {
  execute(patientUserId: string): Promise<AppointmentDTO[]>;
}
