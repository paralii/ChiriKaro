import { Types } from "mongoose";
import type { IQueueRepository } from "@application/interfaces/repositories/IQueueRepository.ts";
import type { IListPatientQueueUseCase } from "@application/interfaces/use-cases/patient/IListPatientQueueUseCase.ts";
import type { PatientQueueEntryDTO } from "@application/dto/patient/patient-queue.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";
import { QueueEntryStatus } from "@domain/enum/queue-entry-status.enum.ts";

export class ListPatientQueueUseCase implements IListPatientQueueUseCase {
  constructor(private readonly queue: IQueueRepository) {}

  async execute(patientUserId: string): Promise<PatientQueueEntryDTO[]> {
    if (!Types.ObjectId.isValid(patientUserId))
      throw new BadRequestError("Authenticated patient identity is invalid");
    const entries = await this.queue.findForPatient(patientUserId);
    const dayQueues = new Map<string, ReturnType<IQueueRepository["listForClinic"]>>();
    entries.forEach((entry) => {
      const key = `${entry.clinicId}:${entry.localDate}:${entry.doctorUserId}`;
      if (!dayQueues.has(key)) {
        dayQueues.set(key, this.queue.listForClinic(entry.clinicId, entry.localDate, entry.doctorUserId));
      }
    });
    await Promise.all(dayQueues.values());
    return Promise.all(entries.map(async (entry) => {
      const dayQueue = await dayQueues.get(`${entry.clinicId}:${entry.localDate}:${entry.doctorUserId}`) ?? [];
      const active = dayQueue.filter((candidate) => [QueueEntryStatus.WAITING, QueueEntryStatus.IN_CONSULTATION].includes(candidate.status));
      const waitingAhead = active.filter((candidate) => candidate.status === QueueEntryStatus.WAITING && candidate.tokenNumber < entry.tokenNumber).length;
      const inConsultation = active.find((candidate) => candidate.status === QueueEntryStatus.IN_CONSULTATION);
      const queuePosition = [QueueEntryStatus.WAITING, QueueEntryStatus.IN_CONSULTATION].includes(entry.status)
        ? (entry.status === QueueEntryStatus.IN_CONSULTATION ? 1 : waitingAhead + (inConsultation ? 1 : 0) + 1)
        : null;
      const completedDurations = dayQueue.flatMap((candidate) => {
        const history = candidate.statusHistory;
        const completed = history.find((event) => event.toStatus === QueueEntryStatus.COMPLETED && event.fromStatus === QueueEntryStatus.IN_CONSULTATION);
        const started = [...history].reverse().find((event) => event.toStatus === QueueEntryStatus.IN_CONSULTATION);
        if (!completed || !started) return [];
        const minutes = (completed.changedAt.getTime() - started.changedAt.getTime()) / 60_000;
        return minutes > 0 && minutes <= 240 ? [minutes] : [];
      });
      const averageDuration = completedDurations.length
        ? completedDurations.reduce((sum, value) => sum + value, 0) / completedDurations.length
        : null;
      const activeConsultationElapsed = inConsultation
        ? Math.max(0, (Date.now() - (inConsultation.statusHistory.find((event) => event.toStatus === QueueEntryStatus.IN_CONSULTATION)?.changedAt.getTime() ?? Date.now())) / 60_000)
        : 0;
      const estimatedWaitMinutes = queuePosition === null || averageDuration === null
        ? null
        : entry.status === QueueEntryStatus.IN_CONSULTATION
          ? 0
          : Math.max(0, (inConsultation ? averageDuration - activeConsultationElapsed : 0) + waitingAhead * averageDuration);
      return {
      appointmentId: entry.appointmentId,
      tokenNumber: entry.tokenNumber,
      kind: entry.kind,
      clinicName: entry.clinicNameSnapshot,
      doctorName: entry.doctorNameSnapshot,
      localDate: entry.localDate,
      timeZone: entry.timeZone,
      status: entry.status,
      statusHistory: entry.statusHistory.map(({ fromStatus, toStatus, changedAt }) => ({
        fromStatus,
        toStatus,
        changedAt,
      })),
      queuePosition,
      estimatedWaitMinutes: estimatedWaitMinutes === null ? null : Math.ceil(estimatedWaitMinutes),
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      };
    }));
  }
}
