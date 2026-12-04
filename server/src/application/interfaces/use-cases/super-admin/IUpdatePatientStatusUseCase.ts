import type { SuperAdminPatientSummary } from "@application/interfaces/repositories/ISuperAdminClinicRepository.ts";

export interface IUpdatePatientStatusUseCase {
  execute(
    patientId: string,
    status: unknown,
  ): Promise<SuperAdminPatientSummary>;
}
