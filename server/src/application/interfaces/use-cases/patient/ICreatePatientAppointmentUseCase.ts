import type {
  AppointmentDTO,
  CreateAppointmentInput,
} from "@application/dto/patient/appointment.dto.ts";
export interface ICreatePatientAppointmentUseCase {
  execute(input: CreateAppointmentInput): Promise<AppointmentDTO>;
}
