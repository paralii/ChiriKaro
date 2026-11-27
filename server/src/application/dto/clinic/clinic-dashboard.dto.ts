import type { ClinicProfileDto } from "@application/dto/clinic/clinic-profile.dto.ts";

export interface ClinicDashboardDto {
  clinic: ClinicProfileDto;
  totalDoctors: number;
  totalStaff: number;
  totalTeamMembers: number;
}
