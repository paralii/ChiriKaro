import type { QueueEntryRecord } from "@domain/entities/booking-workflow.entity.ts";
import { QueueEntryStatus } from "@domain/enum/queue-entry-status.enum.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import type { IUserRepository } from "@application/interfaces/repositories/IUserRepository.ts";
import { Role } from "@domain/value-objects/Role.ts";
import { UserStatus } from "@domain/enum/user-statues.enum.ts";
import { ClinicModel } from "@infrastructure/database/mongodb/models/ClinicModel.ts";

const labels: Record<QueueEntryStatus, string> = {
  [QueueEntryStatus.WAITING]: "waiting in the clinic queue",
  [QueueEntryStatus.IN_CONSULTATION]: "now being seen by the doctor",
  [QueueEntryStatus.COMPLETED]: "completed",
  [QueueEntryStatus.SKIPPED]: "skipped in the queue",
  [QueueEntryStatus.CANCELLED]: "cancelled",
  [QueueEntryStatus.NO_SHOW]: "marked as no-show",
};

export class QueueNotificationService {
  constructor(
    private readonly notifications: ICreateNotificationUseCase,
    private readonly users?: IUserRepository,
  ) {}

  async created(entry: QueueEntryRecord): Promise<void> {
    const notificationType = NotificationType.QUEUE_JOINED;
    const patientPath = entry.appointmentId
      ? `/patient/appointments/${entry.appointmentId}`
      : "/patient/dashboard";
    if (entry.patientUserId)
      await this.safeCreate({
        userId: entry.patientUserId,
        type: notificationType,
        title: "You joined the clinic queue",
        message: `Your token is ${entry.tokenNumber} at ${entry.clinicNameSnapshot}.`,
        targetPath: patientPath,
        eventKey: `queue:${entry.id}:created:patient`,
      });
    await this.safeCreate({
      userId: entry.doctorUserId,
      type: NotificationType.QUEUE_ACTIVITY,
      title: "Patient joined your queue",
      message: `${entry.patientNameSnapshot} joined the queue at ${entry.clinicNameSnapshot} as token ${entry.tokenNumber}.`,
      targetPath: "/doctor/queue",
      eventKey: `queue:${entry.id}:created:doctor`,
    });
    const clinic = await ClinicModel.findById(entry.clinicId)
      .select({ ownerAdminId: 1 })
      .lean()
      .exec()
      .catch(() => null);
    if (clinic?.ownerAdminId)
      await this.safeCreate({
        userId: clinic.ownerAdminId.toString(),
        type: NotificationType.QUEUE_ACTIVITY,
        title: "Patient joined the queue",
        message: `${entry.patientNameSnapshot} joined the queue as token ${entry.tokenNumber}.`,
        targetPath: "/clinic/queue",
        eventKey: `queue:${entry.id}:created:clinic`,
      });
    await this.notifyClinicStaff(entry, {
      type: NotificationType.QUEUE_ACTIVITY,
      title: "Patient joined the queue",
      message: `${entry.patientNameSnapshot} joined the queue as token ${entry.tokenNumber}.`,
      eventKey: `queue:${entry.id}:created:staff`,
    });
  }

  async statusChanged(entry: QueueEntryRecord): Promise<void> {
    if (!entry.patientUserId) return;
    const last = entry.statusHistory.at(-1);
    if (!last || last.toStatus !== entry.status) return;
    const copy: Record<QueueEntryStatus, { title: string; message: string }> = {
      [QueueEntryStatus.WAITING]: {
        title: "Queue status updated",
        message: `You are waiting at ${entry.clinicNameSnapshot}. Your token is ${entry.tokenNumber}.`,
      },
      [QueueEntryStatus.IN_CONSULTATION]: {
        title: "Your turn has arrived",
        message: `${entry.doctorNameSnapshot} is ready to see you at ${entry.clinicNameSnapshot}.`,
      },
      [QueueEntryStatus.COMPLETED]: {
        title: "Visit completed",
        message: `Your queue visit at ${entry.clinicNameSnapshot} is complete.`,
      },
      [QueueEntryStatus.SKIPPED]: {
        title: "Queue status updated",
        message: `Your token was skipped. Please contact the clinic team for help.`,
      },
      [QueueEntryStatus.CANCELLED]: {
        title: "Queue entry cancelled",
        message: `Your queue entry at ${entry.clinicNameSnapshot} was cancelled.`,
      },
      [QueueEntryStatus.NO_SHOW]: {
        title: "Queue status updated",
        message: `Your token was marked no-show. Please contact the clinic team if this is unexpected.`,
      },
    };
    const item = copy[entry.status];
    const path = entry.appointmentId
      ? `/patient/appointments/${entry.appointmentId}`
      : "/patient/dashboard";
    await this.safeCreate({
      userId: entry.patientUserId,
      type: NotificationType.QUEUE_STATUS_CHANGED,
      ...item,
      targetPath: path,
      eventKey: `queue:${entry.id}:status:${entry.statusHistory.length}:${entry.status}`,
    });
    const clinic = await ClinicModel.findById(entry.clinicId)
      .select({ ownerAdminId: 1 })
      .lean()
      .exec()
      .catch(() => null);
    if (clinic?.ownerAdminId)
      await this.safeCreate({
        userId: clinic.ownerAdminId.toString(),
        type: NotificationType.QUEUE_ACTIVITY,
        title: "Queue status changed",
        message: `${entry.patientNameSnapshot}'s token ${entry.tokenNumber} is ${labels[entry.status]}.`,
        targetPath: "/clinic/queue",
        eventKey: `queue:${entry.id}:status:${entry.statusHistory.length}:${entry.status}:clinic`,
      });
    await this.notifyClinicStaff(entry, {
      type: NotificationType.QUEUE_ACTIVITY,
      title: "Queue status changed",
      message: `${entry.patientNameSnapshot}'s token ${entry.tokenNumber} is ${labels[entry.status]}.`,
      eventKey: `queue:${entry.id}:status:${entry.statusHistory.length}:${entry.status}:staff`,
    });
  }

  private async notifyClinicStaff(
    entry: QueueEntryRecord,
    notification: {
      type: NotificationType;
      title: string;
      message: string;
      eventKey: string;
    },
  ): Promise<void> {
    if (!this.users) return;
    const members = await this.users.findByClinic(entry.clinicId).catch(() => []);
    await Promise.all(
      members
        .filter((member) => member.role === Role.STAFF && member.status === UserStatus.ACTIVE)
        .map((member) =>
          this.safeCreate({
            userId: member.id,
            ...notification,
            targetPath: "/staff/queue",
            eventKey: `${notification.eventKey}:${member.id}`,
          }),
        ),
    );
  }

  private async safeCreate(
    input: Parameters<ICreateNotificationUseCase["execute"]>[0],
  ): Promise<void> {
    try {
      await this.notifications.execute(input);
    } catch {
      /* Queue actions should succeed even if notification storage is briefly unavailable. */
    }
  }
}
