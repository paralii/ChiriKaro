import type { IDoctorRepository } from "@application/interfaces/repositories/IDoctorRepository.ts";
import type { IListPendingDoctorFeeChangeRequestsUseCase } from "@application/interfaces/use-cases/doctor/IListPendingDoctorFeeChangeRequestsUseCase.ts";
import type { DoctorFeeChangeRequestDto } from "@application/dto/doctor/doctor-fee-change-request.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";
import { toDoctorFeeChangeRequestDto } from "@application/mappers/doctor-fee-change-request.mapper.ts";

export class ListPendingDoctorFeeChangeRequestsUseCase implements IListPendingDoctorFeeChangeRequestsUseCase {
  constructor(private readonly _doctorRepository: IDoctorRepository) {}

  async execute(clinicId: string): Promise<DoctorFeeChangeRequestDto[]> {
    if (!/^[a-f\d]{24}$/i.test(clinicId)) {
      throw new BadRequestError("Clinic id is invalid");
    }

    const doctors = await this._doctorRepository.findByClinic(clinicId);
    return doctors.flatMap((doctor) =>
      doctor.feeChangeRequests
        .filter((request) => request.status === "PENDING")
        .map((request) => ({
          ...toDoctorFeeChangeRequestDto(doctor, request.id),
          doctorName: `${doctor.firstName} ${doctor.lastName}`.trim(),
        })),
    );
  }
}
