import { ClinicStatus } from "@domain/enum/clinic-status.enum.ts";
import type { ISuperAdminClinicRepository } from "@application/interfaces/repositories/ISuperAdminClinicRepository.ts";
import type { IUpdateClinicStatusUseCase } from "@application/interfaces/use-cases/super-admin/IUpdateClinicStatusUseCase.ts";
import type {
  ClinicSummaryDTO,
  UpdateClinicStatusDTO,
} from "@application/dto/super-admin/clinic-management.dto.ts";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { toClinicSummaryDTO } from "@application/mappers/clinic-summary.mapper.ts";
import type { ICreateNotificationUseCase } from "@application/interfaces/use-cases/notifications/ICreateNotificationUseCase.ts";
import { NotificationType } from "@domain/enum/notification-type.enum.ts";

const ALLOWED_TRANSITIONS: Record<ClinicStatus, ClinicStatus[]> = {
  [ClinicStatus.PENDING]: [ClinicStatus.APPROVED, ClinicStatus.REJECTED],
  [ClinicStatus.APPROVED]: [ClinicStatus.BLOCKED],
  [ClinicStatus.REJECTED]: [],
  [ClinicStatus.BLOCKED]: [ClinicStatus.APPROVED],
};

export class UpdateClinicStatusUseCase implements IUpdateClinicStatusUseCase {
  constructor(
    private readonly clinicRepository: ISuperAdminClinicRepository,
    private readonly notifications: ICreateNotificationUseCase,
  ) {}

  async execute(dto: UpdateClinicStatusDTO): Promise<ClinicSummaryDTO> {
    if (!/^[a-f\d]{24}$/i.test(dto.clinicId)) {
      throw new BadRequestError("Clinic id is invalid");
    }
    if (
      typeof dto.status !== "string" ||
      !Object.values(ClinicStatus).includes(dto.status as ClinicStatus)
    ) {
      throw new ValidationError("Invalid clinic status");
    }
    const status = dto.status as ClinicStatus;

    const clinic = await this.clinicRepository.findById(dto.clinicId);
    if (!clinic) throw new NotFoundError("Clinic");
    const previousStatus = clinic.status;
    if (!ALLOWED_TRANSITIONS[clinic.status].includes(status)) {
      throw new ConflictError(
        `Clinic cannot transition from ${clinic.status} to ${status}`,
      );
    }
    const isApplicationReview =
      status === ClinicStatus.REJECTED ||
      (status === ClinicStatus.APPROVED &&
        clinic.status === ClinicStatus.PENDING);
    if (isApplicationReview && clinic.setupStatus !== "PENDING_VERIFICATION") {
      throw new ConflictError(
        "Clinic setup must be submitted for verification before review",
      );
    }

    switch (status) {
      case ClinicStatus.APPROVED:
        if (clinic.status === ClinicStatus.BLOCKED)
          clinic.unblock(dto.reviewerId ?? null);
        else clinic.approve(dto.reviewerId ?? null);
        break;
      case ClinicStatus.REJECTED:
        if (
          typeof dto.reason !== "string" ||
          !dto.reason.trim() ||
          dto.reason.trim().length > 1000
        )
          throw new ValidationError(
            "A rejection reason of 1 to 1000 characters is required",
          );
        clinic.reject(dto.reason, dto.reviewerId ?? null);
        break;
      case ClinicStatus.BLOCKED:
        clinic.block(dto.reviewerId ?? null);
        break;
      case ClinicStatus.PENDING:
        throw new ConflictError(
          "Clinic applications return to review only after clinic resubmission",
        );
    }

    const saved = await this.clinicRepository.save(clinic);
    const ownerAdminId = clinic.ownerAdminId;
    if (
      ownerAdminId &&
      previousStatus === ClinicStatus.PENDING &&
      (status === ClinicStatus.APPROVED || status === ClinicStatus.REJECTED)
    ) {
      const approved = status === ClinicStatus.APPROVED;
      const reason =
        typeof dto.reason === "string" ? dto.reason.trim() : "";
      const message = approved
        ? `Your clinic, ${clinic.name}, has been approved. You can now access your clinic workspace.`
        : `Your clinic application was rejected${reason ? `: ${reason}` : ''}. Please review the requested changes and resubmit.`;
      try {
        await this.notifications.execute({
          userId: ownerAdminId,
          type: NotificationType.SYSTEM,
          title: approved ? "Clinic application approved" : "Clinic application rejected",
          message: message.slice(0, 500),
          targetPath: "/clinic/dashboard",
          eventKey: `clinic:${dto.clinicId}:review:${status}:${saved.updatedAt.getTime()}`,
        });
      } catch {
        // A review decision should remain saved if notification delivery fails.
      }
    }
    return toClinicSummaryDTO(saved);
  }
}
