import type {
  PatientListQueryDTO,
  PatientListResultDTO,
} from "@application/dto/super-admin/clinic-management.dto.ts";

export interface IListPatientsUseCase {
  execute(query: PatientListQueryDTO): Promise<PatientListResultDTO>;
}
