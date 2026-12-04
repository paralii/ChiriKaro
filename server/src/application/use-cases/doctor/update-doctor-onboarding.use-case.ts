import { Doctor } from "@domain/entities/doctor.entity.ts";
import type { Clinic } from "@domain/entities/clinic.entity.ts";
import type { IDoctorRepository } from "@application/interfaces/repositories/IDoctorRepository.ts";
import type { IClinicRepository } from "@application/interfaces/repositories/IClinicRepository.ts";
import type { IUpdateDoctorOnboardingUseCase } from "@application/interfaces/use-cases/doctor/IUpdateDoctorOnboardingUseCase.ts";
import type {
  DoctorOnboardingDto,
  UpdateDoctorOnboardingDto,
} from "@application/dto/doctor/doctor-onboarding.dto.ts";
import { BadRequestError, ValidationError } from "@shared/errors/index.ts";
import { toDoctorOnboardingDTO } from "@application/mappers/doctor-onboarding.mapper.ts";
import type { IValidateDoctorOnboardingUpdatesUseCase } from "@application/interfaces/use-cases/doctor/IValidateDoctorOnboardingUpdatesUseCase.ts";
import type { IApplyDoctorOnboardingUpdatesUseCase } from "@application/interfaces/use-cases/doctor/IApplyDoctorOnboardingUpdatesUseCase.ts";

export class UpdateDoctorOnboardingUseCase implements IUpdateDoctorOnboardingUseCase {
  constructor(
    private readonly _doctorRepository: IDoctorRepository,
    private readonly _clinicRepository: IClinicRepository,
    private readonly _validateUpdates: IValidateDoctorOnboardingUpdatesUseCase,
    private readonly _applyUpdates: IApplyDoctorOnboardingUpdatesUseCase,
  ) {}

  async execute(dto: UpdateDoctorOnboardingDto): Promise<DoctorOnboardingDto> {
    this.validateIds(dto.userId, dto.clinicId);
    this._validateUpdates.execute(dto.step, dto.updates);
    const updates = dto.updates as Record<string, unknown>;

    const needsClinic =
      dto.step === "practice" &&
      (updates.specializations !== undefined ||
        updates.workingHours !== undefined);
    const clinicForUpdate = needsClinic
      ? await this.requireClinic(dto.clinicId)
      : null;
    this._validateUpdates.execute(
      dto.step,
      dto.updates,
      clinicForUpdate ?? undefined,
    );

    let doctor = await this._doctorRepository.findByUserId(dto.userId);
    if (doctor && doctor.clinicId !== dto.clinicId)
      throw new BadRequestError("Doctor profile belongs to another clinic");
    if (!doctor) doctor = this.createDoctor(dto, updates);

    this._applyUpdates.execute(
      doctor,
      dto.step,
      updates,
      clinicForUpdate ?? undefined,
    );

    const [saved, clinic] = await Promise.all([
      this._doctorRepository.save(doctor),
      this._clinicRepository.findById(dto.clinicId),
    ]);
    return {
      ...toDoctorOnboardingDTO(saved),
      clinicSpecializations: clinic?.specializations ?? [],
      clinicWorkingHours: clinic?.workingHours ?? [],
    };
  }

  private validateIds(userId: string, clinicId: string): void {
    if (!/^[a-f\d]{24}$/i.test(userId) || !/^[a-f\d]{24}$/i.test(clinicId)) {
      throw new BadRequestError("Doctor or clinic id is invalid");
    }
  }

  private async requireClinic(clinicId: string): Promise<Clinic> {
    const clinic = await this._clinicRepository.findById(clinicId);
    if (!clinic) throw new BadRequestError("Clinic could not be found");
    return clinic;
  }

  private createDoctor(
    dto: UpdateDoctorOnboardingDto,
    updates: Record<string, unknown>,
  ): Doctor {
    if (
      dto.step !== "basic" ||
      typeof updates.firstName !== "string" ||
      typeof updates.lastName !== "string"
    ) {
      throw new ValidationError("Complete the basic step first");
    }
    return Doctor.create({
      userId: dto.userId,
      clinicId: dto.clinicId,
      firstName: updates.firstName,
      lastName: updates.lastName,
    });
  }
}
