import type {
  QueueEntryDto,
  TransitionQueueEntryInput,
} from "@application/dto/clinic/queue.dto.ts";
export interface ITransitionQueueEntryUseCase {
  execute(input: TransitionQueueEntryInput): Promise<QueueEntryDto>;
}
