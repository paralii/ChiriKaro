import type { QueueEntryStatus } from "@domain/enum/queue-entry-status.enum.ts";

export interface PatientQueueEntryDTO {
  appointmentId: string | null;
  tokenNumber: number;
  kind: "WALK_IN" | "APPOINTMENT";
  clinicName: string;
  doctorName: string;
  localDate: string;
  timeZone: string;
  status: QueueEntryStatus;
  statusHistory: Array<{
    fromStatus: QueueEntryStatus | null;
    toStatus: QueueEntryStatus;
    changedAt: Date;
  }>;
  queuePosition: number | null;
  estimatedWaitMinutes: number | null;
  createdAt: Date;
  updatedAt: Date;
}
