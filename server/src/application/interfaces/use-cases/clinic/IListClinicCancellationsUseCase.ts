import type { ClinicCancellationDTO } from "@application/dto/patient/appointment.dto.ts";

export interface IListClinicCancellationsUseCase {
  execute(clinicId: string): Promise<ClinicCancellationDTO[]>;
}
