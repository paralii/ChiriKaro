import type { ClinicCancellationDTO } from "@application/dto/patient/appointment.dto.ts";
export interface IClinicCancellationUseCase {
  list(clinicId: string): Promise<ClinicCancellationDTO[]>;
  review(input: { appointmentId: string; clinicId: string; actorId: string; status: "APPROVED" | "REJECTED"; reason?: string }): Promise<ClinicCancellationDTO>;
}
