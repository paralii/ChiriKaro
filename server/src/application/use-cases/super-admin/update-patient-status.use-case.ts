import type { ISuperAdminClinicRepository } from "@application/interfaces/repositories/ISuperAdminClinicRepository.ts";
import type { IUpdatePatientStatusUseCase } from "@application/interfaces/use-cases/super-admin/IUpdatePatientStatusUseCase.ts";
import {
  BadRequestError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";

export class UpdatePatientStatusUseCase implements IUpdatePatientStatusUseCase {
  constructor(private readonly repository: ISuperAdminClinicRepository) {}

  async execute(patientId: string, status: unknown) {
    if (!/^[a-f\d]{24}$/i.test(patientId))
      throw new BadRequestError("Patient id is invalid");
    if (status !== "ACTIVE" && status !== "SUSPENDED")
      throw new ValidationError("Patient status must be ACTIVE or SUSPENDED");
    const patient = await this.repository.updatePatientStatus(
      patientId,
      status,
    );
    if (!patient) throw new NotFoundError("Patient");
    return patient;
  }
}
