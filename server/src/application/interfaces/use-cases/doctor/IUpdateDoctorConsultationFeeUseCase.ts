import type {
  DoctorConsultationFeeDto,
  UpdateDoctorConsultationFeeDto,
} from "@application/dto/doctor/doctor-consultation-fee.dto.ts";

export interface IUpdateDoctorConsultationFeeUseCase {
  execute(
    dto: UpdateDoctorConsultationFeeDto,
  ): Promise<DoctorConsultationFeeDto>;
}
