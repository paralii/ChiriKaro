import type {
  AppointmentDTO,
  RescheduleAppointmentInput,
} from "@application/dto/patient/appointment.dto.ts";
export interface IReschedulePatientAppointmentUseCase {
  execute(input: RescheduleAppointmentInput): Promise<AppointmentDTO>;
}
