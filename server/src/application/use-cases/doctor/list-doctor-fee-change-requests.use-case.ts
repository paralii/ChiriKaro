import type { IDoctorRepository } from "@application/interfaces/repositories/IDoctorRepository.ts";
import type { IListDoctorFeeChangeRequestsUseCase } from "@application/interfaces/use-cases/doctor/IListDoctorFeeChangeRequestsUseCase.ts";
import type { DoctorFeeChangeRequestDto } from "@application/dto/doctor/doctor-fee-change-request.dto.ts";
import { BadRequestError, NotFoundError } from "@shared/errors/index.ts";
import { toDoctorFeeChangeRequestDto } from "@application/mappers/doctor-fee-change-request.mapper.ts";

export class ListDoctorFeeChangeRequestsUseCase implements IListDoctorFeeChangeRequestsUseCase {
  constructor(private readonly _doctorRepository: IDoctorRepository) {}

  async execute(
    userId: string,
    clinicId: string,
  ): Promise<DoctorFeeChangeRequestDto[]> {
    if (!/^[a-f\d]{24}$/i.test(userId) || !/^[a-f\d]{24}$/i.test(clinicId)) {
      throw new BadRequestError("Doctor or clinic id is invalid");
    }

    const doctor = await this._doctorRepository.findByUserId(userId);
    if (!doctor || doctor.clinicId !== clinicId) {
      throw new NotFoundError("Doctor profile");
    }

    return doctor.feeChangeRequests.map((request) =>
      toDoctorFeeChangeRequestDto(doctor, request.id),
    );
  }
}
