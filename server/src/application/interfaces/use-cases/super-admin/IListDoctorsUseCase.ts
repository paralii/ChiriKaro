import type {
  DoctorListQueryDTO,
  DoctorListResultDTO,
} from "@application/dto/super-admin/clinic-management.dto.ts";

export interface IListDoctorsUseCase {
  execute(query: DoctorListQueryDTO): Promise<DoctorListResultDTO>;
}
