import type { CheckInAppointmentOptionDto } from "@application/dto/clinic/queue.dto.ts";

export interface IListCheckInAppointmentsUseCase {
  execute(input: {
    clinicId: string;
    actorRole: string;
  }): Promise<CheckInAppointmentOptionDto[]>;
}
