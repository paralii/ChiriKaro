import type {
  DoctorFeeChangeRequestDto,
  ReviewDoctorFeeChangeRequestDto,
} from "@application/dto/doctor/doctor-fee-change-request.dto.ts";

export interface IReviewDoctorFeeChangeRequestUseCase {
  execute(
    dto: ReviewDoctorFeeChangeRequestDto,
  ): Promise<DoctorFeeChangeRequestDto>;
}
