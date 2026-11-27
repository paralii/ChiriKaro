export interface DoctorConsultationFeeDto {
  doctorId: string;
  consultationFee: number | null;
  updatedAt: Date;
}

export interface UpdateDoctorConsultationFeeDto {
  doctorId: string;
  clinicId: string;
  consultationFee: unknown;
}
