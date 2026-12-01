import type {
  CheckInAppointmentInput,
  QueueEntryDto,
} from "@application/dto/clinic/queue.dto.ts";
export interface ICheckInAppointmentUseCase {
  execute(input: CheckInAppointmentInput): Promise<QueueEntryDto>;
}
