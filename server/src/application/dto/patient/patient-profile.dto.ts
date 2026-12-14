export interface UpdatePatientProfileDTO {
  userId: string;
  name?: unknown;
}

export interface PatientProfileDTO {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  createdAt: Date;
  updatedAt: Date;
}
