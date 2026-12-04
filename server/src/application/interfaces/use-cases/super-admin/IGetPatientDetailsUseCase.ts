import type { SuperAdminPatientSummary } from "@application/interfaces/repositories/ISuperAdminClinicRepository.ts";

export interface IGetPatientDetailsUseCase {
  execute(
    patientId: string,
  ): Promise<
    SuperAdminPatientSummary & { updatedAt: Date; avatar: string | null }
  >;
}
