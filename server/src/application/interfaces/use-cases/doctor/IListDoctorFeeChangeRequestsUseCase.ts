import type { DoctorFeeChangeRequestDto } from "@application/dto/doctor/doctor-fee-change-request.dto.ts";

export interface IListDoctorFeeChangeRequestsUseCase {
  execute(
    userId: string,
    clinicId: string,
  ): Promise<DoctorFeeChangeRequestDto[]>;
}
