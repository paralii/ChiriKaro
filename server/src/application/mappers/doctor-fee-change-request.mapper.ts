import type { DoctorFeeChangeRequestDto } from "@application/dto/doctor/doctor-fee-change-request.dto.ts";
import type { Doctor } from "@domain/entities/doctor.entity.ts";
import { NotFoundError } from "@shared/errors/index.ts";

export function toDoctorFeeChangeRequestDto(
  doctor: Doctor,
  requestId: string,
): DoctorFeeChangeRequestDto {
  const request = doctor.feeChangeRequests.find(
    (item) => item.id === requestId,
  );
  if (!request) throw new NotFoundError("Fee change request");

  return {
    requestId: request.id,
    doctorId: doctor.id!,
    currentFeeAtRequest: request.currentFeeAtRequest,
    requestedFee: request.requestedFee,
    reason: request.reason,
    status: request.status,
    reviewReason: request.reviewReason,
    requestedAt: request.requestedAt,
    reviewedAt: request.reviewedAt,
  };
}
