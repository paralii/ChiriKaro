import type {
  QueueEntryDto,
  RegisterWalkInInput,
} from "@application/dto/clinic/queue.dto.ts";
export interface IRegisterWalkInUseCase {
  execute(input: RegisterWalkInInput): Promise<QueueEntryDto>;
}
