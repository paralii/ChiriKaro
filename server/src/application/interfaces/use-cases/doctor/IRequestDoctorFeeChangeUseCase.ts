import type {
  CreateDoctorFeeChangeRequestDto,
  DoctorFeeChangeRequestDto,
} from "@application/dto/doctor/doctor-fee-change-request.dto.ts";

export interface IRequestDoctorFeeChangeUseCase {
  execute(
    userId: string,
    clinicId: string,
    dto: CreateDoctorFeeChangeRequestDto,
  ): Promise<DoctorFeeChangeRequestDto>;
}
