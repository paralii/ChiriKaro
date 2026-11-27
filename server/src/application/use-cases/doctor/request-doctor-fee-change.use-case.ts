import { DomainError } from "@domain/error/DomainError.ts";
import type { IDoctorRepository } from "@application/interfaces/repositories/IDoctorRepository.ts";
import type { IIdGenerator } from "@application/interfaces/services/IIdGenerator.ts";
import type { IRequestDoctorFeeChangeUseCase } from "@application/interfaces/use-cases/doctor/IRequestDoctorFeeChangeUseCase.ts";
import type {
  CreateDoctorFeeChangeRequestDto,
  DoctorFeeChangeRequestDto,
} from "@application/dto/doctor/doctor-fee-change-request.dto.ts";
import {
  BadRequestError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { toDoctorFeeChangeRequestDto } from "@application/mappers/doctor-fee-change-request.mapper.ts";

export class RequestDoctorFeeChangeUseCase implements IRequestDoctorFeeChangeUseCase {
  constructor(
    private readonly _doctorRepository: IDoctorRepository,
    private readonly _idGenerator: IIdGenerator,
  ) {}

  async execute(
    userId: string,
    clinicId: string,
    dto: CreateDoctorFeeChangeRequestDto,
  ): Promise<DoctorFeeChangeRequestDto> {
    if (!/^[a-f\d]{24}$/i.test(userId) || !/^[a-f\d]{24}$/i.test(clinicId)) {
      throw new BadRequestError("Doctor or clinic id is invalid");
    }
    if (
      typeof dto.requestedFee !== "number" ||
      !Number.isFinite(dto.requestedFee)
    ) {
      throw new ValidationError("requestedFee must be a valid number");
    }
    if (
      dto.reason !== undefined &&
      dto.reason !== null &&
      typeof dto.reason !== "string"
    ) {
      throw new ValidationError("reason must be a string");
    }

    const doctor = await this._doctorRepository.findByUserId(userId);
    if (!doctor || doctor.clinicId !== clinicId) {
      throw new NotFoundError("Doctor profile");
    }

    try {
      const request = doctor.requestConsultationFeeChange(
        this._idGenerator.generate(),
        dto.requestedFee,
        (dto.reason as string | null | undefined) ?? null,
      );
      const savedDoctor = await this._doctorRepository.save(doctor);
      return toDoctorFeeChangeRequestDto(savedDoctor, request.id);
    } catch (error) {
      if (error instanceof DomainError)
        throw new ValidationError(error.message);
      throw error;
    }
  }
}
