import type { ClinicCancellationDTO } from "@application/dto/patient/appointment.dto.ts";

export interface IReviewClinicCancellationUseCase {
  execute(input: {
    appointmentId: string;
    clinicId: string;
    actorId: string;
    status: "APPROVED" | "REJECTED";
    reason?: string;
  }): Promise<ClinicCancellationDTO>;
}
