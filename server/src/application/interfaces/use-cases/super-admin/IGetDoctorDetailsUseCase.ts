import type { DoctorDetailDTO } from "@application/dto/super-admin/clinic-management.dto.ts";

export interface IGetDoctorDetailsUseCase {
  execute(doctorId: string): Promise<DoctorDetailDTO>;
}
