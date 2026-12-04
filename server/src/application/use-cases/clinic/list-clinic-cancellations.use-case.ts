import type { IAppointmentRepository } from "@application/interfaces/repositories/IAppointmentRepository.ts";
import type { IListClinicCancellationsUseCase } from "@application/interfaces/use-cases/clinic/IListClinicCancellationsUseCase.ts";
import type { ClinicCancellationDTO } from "@application/dto/patient/appointment.dto.ts";
import { validateClinicId } from "./clinic-cancellation.validation.ts";

export class ListClinicCancellationsUseCase implements IListClinicCancellationsUseCase {
  constructor(
    private readonly appointments: Pick<
      IAppointmentRepository,
      "listPendingCancellations"
    >,
  ) {}
  execute(clinicId: string): Promise<ClinicCancellationDTO[]> {
    validateClinicId(clinicId);
    return this.appointments.listPendingCancellations(clinicId);
  }
}
