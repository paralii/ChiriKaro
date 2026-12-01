import { DomainError } from "@domain/error/DomainError.ts";
import type { IDoctorRepository } from "@application/interfaces/repositories/IDoctorRepository.ts";
import type { IReviewDoctorFeeChangeRequestUseCase } from "@application/interfaces/use-cases/doctor/IReviewDoctorFeeChangeRequestUseCase.ts";
import type {
  DoctorFeeChangeRequestDto,
  ReviewDoctorFeeChangeRequestDto,
} from "@application/dto/doctor/doctor-fee-change-request.dto.ts";
import {
  BadRequestError,
  NotFoundError,
  ValidationError,
} from "@shared/errors/index.ts";
import { toDoctorFeeChangeRequestDto } from "@application/mappers/doctor-fee-change-request.mapper.ts";

export class ReviewDoctorFeeChangeRequestUseCase implements IReviewDoctorFeeChangeRequestUseCase {
  constructor(private readonly _doctorRepository: IDoctorRepository) {}

  async execute(
    dto: ReviewDoctorFeeChangeRequestDto,
  ): Promise<DoctorFeeChangeRequestDto> {
    if (
      !/^[a-f\d]{24}$/i.test(dto.clinicId) ||
      !/^[a-f\d]{24}$/i.test(dto.doctorId)
    ) {
      throw new BadRequestError("Doctor or clinic id is invalid");
    }
    if (typeof dto.requestId !== "string" || !dto.requestId.trim()) {
      throw new BadRequestError("Fee change request id is invalid");
    }
    if (dto.decision !== "APPROVED" && dto.decision !== "REJECTED") {
      throw new ValidationError("decision must be APPROVED or REJECTED");
    }
    if (
      dto.reason !== undefined &&
      dto.reason !== null &&
      typeof dto.reason !== "string"
    ) {
      throw new ValidationError("reason must be a string");
    }

    const doctor = await this._doctorRepository.findByIdAndClinic(
      dto.doctorId,
      dto.clinicId,
    );
    if (!doctor) throw new NotFoundError("Doctor");

    try {
      const request = doctor.reviewConsultationFeeChange(
        dto.requestId,
        dto.decision,
        dto.reviewerId,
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
