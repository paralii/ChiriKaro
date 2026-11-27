export type DoctorFeeChangeRequestStatus = "PENDING" | "APPROVED" | "REJECTED";
export interface DoctorFeeChangeRequestDto {
  requestId: string;
  doctorId: string;
  doctorName?: string;
  currentFeeAtRequest: number | null;
  requestedFee: number;
  reason: string | null;
  status: DoctorFeeChangeRequestStatus;
  reviewReason: string | null;
  requestedAt: Date;
  reviewedAt: Date | null;
}
export interface CreateDoctorFeeChangeRequestDto {
  requestedFee: unknown;
  reason?: unknown;
}
export interface ReviewDoctorFeeChangeRequestDto {
  doctorId: string;
  requestId: string;
  decision: unknown;
  reason?: unknown;
  reviewerId: string;
  clinicId: string;
}
