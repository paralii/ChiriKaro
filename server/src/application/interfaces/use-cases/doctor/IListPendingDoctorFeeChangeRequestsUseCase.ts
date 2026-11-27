import type { DoctorFeeChangeRequestDto } from "@application/dto/doctor/doctor-fee-change-request.dto.ts";

export interface IListPendingDoctorFeeChangeRequestsUseCase {
  execute(clinicId: string): Promise<DoctorFeeChangeRequestDto[]>;
}
