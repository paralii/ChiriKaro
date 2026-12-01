import type { ClinicStatus } from "@domain/enum/clinic-status.enum.ts";
import type { ClinicSetupStatus } from "@domain/enum/clinic-setup-status.enum.ts";
import type { ClinicWorkingHour } from "@domain/entities/clinic.entity.ts";

export interface ClinicDocumentDto {
  documentType: string;
  uploadedAt: Date;
}

export interface ClinicProfileDto {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  contactEmail: string | null;
  registrationNumber: string | null;
  status: ClinicStatus;
  specializations: string[];
  workingHours: ClinicWorkingHour[];
  timeZone: string;
  documents: ClinicDocumentDto[];
  setupStatus: ClinicSetupStatus;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateClinicProfileDto {
  clinicId: string;
  updates: unknown;
}
