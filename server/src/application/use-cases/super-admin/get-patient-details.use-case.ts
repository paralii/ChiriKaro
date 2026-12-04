import type { ISuperAdminClinicRepository } from "@application/interfaces/repositories/ISuperAdminClinicRepository.ts";
import type { IGetPatientDetailsUseCase } from "@application/interfaces/use-cases/super-admin/IGetPatientDetailsUseCase.ts";
import { BadRequestError, NotFoundError } from "@shared/errors/index.ts";

export class GetPatientDetailsUseCase implements IGetPatientDetailsUseCase {
  constructor(private readonly repository: ISuperAdminClinicRepository) {}

  async execute(patientId: string) {
    if (!/^[a-f\d]{24}$/i.test(patientId))
      throw new BadRequestError("Patient id is invalid");
    const patient = await this.repository.findPatientById(patientId);
    if (!patient) throw new NotFoundError("Patient");
    return patient;
  }
}
