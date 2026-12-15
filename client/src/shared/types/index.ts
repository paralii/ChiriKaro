import type { Role } from "@/features/auth/store/authSlice";

export type AuthResult = {
  user: { id: string; name: string; email: string; role: Role ; clinicId?: string | null; avatar?: string | null; status?: string };
  accessToken: string;
  refreshToken: string;
};
export type LoginResponse = { success: boolean; message: string; data?: AuthResult['user'] };
export type RegisterResult = {
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  message: string;
};

export type ClinicStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED';
export type PublicDirectoryListing = {
  listingId: string;
  clinicName: string;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  doctorName: string;
  doctorAvatar: string | null;
  professionalTitle: string | null;
  specializations: string[];
  consultationFee: number;
  currency: 'INR';
};
export type PublicClinicProfile = {
  name: string;
  avatar: string | null;
  description: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  specializations: string[];
  doctors: Array<Pick<PublicDirectoryListing, 'listingId' | 'doctorName' | 'professionalTitle' | 'specializations' | 'consultationFee' | 'currency'> & { avatar: string | null }>;
};
export type PublicDoctorProfile = {
  listingId: string;
  name: string;
  avatar: string | null;
  professionalTitle: string | null;
  qualifications: string[];
  yearsOfExperience: number | null;
  specializations: string[];
  consultationFee: number;
  currency: 'INR';
  clinic: { listingId: string; name: string; address: string | null; city: string | null; state: string | null; pincode: string | null; phone: string | null };
};
export type PublicDirectoryPage = { items: PublicDirectoryListing[]; page: number; limit: number; totalItems: number; totalPages: number };
export type DatedAvailability = { clinicTimeZone: string; localDate: string; slots: Array<{ startAt: string; endAt: string; localStartTime: string; localEndTime: string }> };
export type PatientAppointment = {
  appointmentId: string;
  reference: string;
  listingId: string;
  clinicName: string;
  doctorName: string;
  localDate: string;
  timeZone: string;
  startsAt: string;
  endsAt: string;
  localStartTime: string;
  localEndTime: string;
  feeAmountMinor: number;
  feeCurrency: string;
  status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
  holdExpiresAt: string;
  holdExpired: boolean;
  changeWindowOpen: boolean;
  createdAt: string;
  rescheduleCount: number;
  changeHistory: Array<{ type: 'CANCELLED' | 'RESCHEDULED'; previousLocalDate: string; previousStartsAt: string; previousEndsAt: string; previousLocalStartTime: string; previousLocalEndTime: string; changedAt: string }>;
  cancellationRefundReviewStatus?: 'NOT_REQUIRED' | 'PENDING_REVIEW';
  cancellationRequest?: { status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'AUTO_APPROVED'; reason: string; requestedAt: string; reviewedAt: string | null; reviewReason: string | null; refundAmountMinor: number } | null;
};
export type Clinic = { id: string; name: string; address?: string | null; city?: string | null; state?: string | null; pincode?: string | null; phone?: string | null; ownerName?: string | null; contactEmail?: string | null; registrationNumber?: string | null; status: ClinicStatus; setupStatus?: string; specializations?: string[]; workingHours?: WorkingHour[]; documents?: ClinicDocument[]; reviewHistory?: Array<{ decision: 'APPROVED' | 'REJECTED' | 'BLOCKED' | 'UNBLOCKED'; reason: string | null; reviewedAt: string }>; doctors?: Array<{ name: string; professionalTitle: string | null; verificationStatus: string; specializations: string[] }>; staff?: Array<{ name: string; role: 'CLINIC_ADMIN' | 'STAFF'; status: string }>; isActive?: boolean; createdAt?: string; updatedAt?: string };
export type ClinicSummary = { total: number; pending: number; approved: number; rejected: number; blocked: number };
export type SuperAdminPatient = { id: string; name: string; email: string; status: 'ACTIVE' | 'SUSPENDED'; createdAt: string; updatedAt?: string; avatar?: string | null };
export type SuperAdminDoctor = { id: string; name: string; email: string | null; clinicName: string | null; professionalTitle: string | null; verificationStatus: string; specializations: string[]; consultationFee: number | null };
export type SuperAdminDoctorDetail = Omit<SuperAdminDoctor, 'id'> & { qualifications: string[]; yearsOfExperience: number | null; registrationNumber: string | null; registrationAuthority: string | null; rejectionReason: string | null; procedures: string[]; workingHours: WorkingHour[]; documents: Array<{ documentType: string; status: string; uploadedAt: string; rejectionReason: string | null }>; createdAt: string; updatedAt: string };
export type SuperAdminDoctorStatistics = {
  total: number;
  verified: number;
  pendingVerification: number;
  rejected: number;
  verificationOverview: {
    notStarted: number;
    inProgress: number;
    pendingVerification: number;
    verified: number;
    rejected: number;
  };
};
export type SuperAdminStatistics = { clinics: ClinicSummary; doctors: SuperAdminDoctorStatistics };
export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';
export type AnalyticsDTO = {
  range: { key: AnalyticsRange; from: string | null; to: string; timezone: string; granularity: 'day' | 'week' | 'month' };
  summary: Record<string, number>;
  totals: Record<string, number>;
  period: Record<string, number>;
  operational: { waitingQueueCount: number; inProgressQueueCount: number };
  distributions: { appointments: Array<{ status: string; count: number }>; payments: Array<{ status: string; count: number }>; doctors: Array<{ status: string; count: number }>; clinics: Array<{ status: string; count: number }> };
  trends: Record<string, Array<{ date: string; count: number; amountMinor?: number }>>;
  clinicRankings: Array<{ clinicId: string; name: string; appointments: number; consultations: number; revenueMinor: number }>;
  doctorRankings: Array<{ doctorUserId: string; name: string; appointments: number; consultations: number }>;
  doctorActivity: Array<{ doctorUserId: string; name: string; date: string; appointments: number; consultations: number }>;
  doctorDistribution: Array<{ clinicId: string; count: number }>;
};
export type RoleDashboard = {
  user: { id: string; name: string; role: Role; clinicId: string | null };
  clinic: { id: string; name: string; status: ClinicStatus } | null;
};
export type PatientProfile = { id: string; name: string; email: string; avatar: string | null; createdAt: string; updatedAt: string };
export type Invitation = { id: string; email: string; role: 'DOCTOR' | 'STAFF'; clinicId: string; status: string; expiresAt: string; createdAt: string };
export type InvitationValidation = { email: string; role: 'DOCTOR' | 'STAFF'; clinicId: string; clinicName: string; expiresAt: string };
export type WorkingHour = { day: string; isOpen: boolean; startTime: string; endTime: string };
export type ClinicDocument = { documentType: string; documentKey?: string; uploadedAt: string };
export type ClinicProfile = {
  id: string; name: string; description?: string | null; address: string | null; city: string | null; state: string | null;
  pincode: string | null; phone: string | null; ownerName?: string | null; contactEmail: string | null;
  registrationNumber: string | null; specializations: string[];
  workingHours: WorkingHour[]; timeZone: string; documents: ClinicDocument[]; status: ClinicStatus; setupStatus?: string;
  rejectionReason?: string | null;
  createdAt?: string; updatedAt?: string;
};
export type ClinicDashboard = { clinic: ClinicProfile; totalDoctors: number; totalStaff: number; totalTeamMembers: number };
export type DoctorDocument = { documentType: string; documentUrl: string; status: string; uploadedAt: string; rejectionReason?: string | null };
export type DoctorProfile = {
  firstName: string; lastName: string; phone: string | null; gender: string | null; dateOfBirth: string | null;
  professionalTitle: string | null; qualification: string | null; yearsOfExperience: number | null;
  registrationNumber: string | null; registrationAuthority: string | null; bio: string | null;
  specializations: string[]; procedures: string[]; workingHours: WorkingHour[]; consultationFee: number | null;
  slotDuration: number; bufferMinutes: number; verificationStatus: string; onboardingProgress: number;
  documents: DoctorDocument[]; rejectionReason: string | null;
};
export type DoctorDayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
export type DoctorGender = 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
export type DoctorOnboardingStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
export type DoctorOnboardingStep = 'basic' | 'professional' | 'practice';
export type DoctorOnboardingProfile = {
  id: string;
  firstName: string;
  lastName: string;
  gender: DoctorGender | null;
  dateOfBirth: string | null;
  professionalTitle: string | null;
  qualifications: string[];
  yearsOfExperience: number | null;
  registrationNumber: string | null;
  registrationAuthority: string | null;
  specializations: string[];
  procedures: string[];
  workingHours: Array<{ day: DoctorDayOfWeek; isOpen: boolean; startTime: string; endTime: string }>;
  documents: Array<{ documentType: string; status: string; uploadedAt: string; verifiedAt: string | null; rejectionReason: string | null }>;
  onboardingStatus: DoctorOnboardingStatus;
  rejectionReason: string | null;
  createdAt?: string;
  updatedAt?: string;
};
export type DoctorOnboardingDTO = { onboardingStatus: DoctorOnboardingStatus; profile: DoctorOnboardingProfile | null; clinicSpecializations?: string[]; clinicWorkingHours?: WorkingHour[] };
export type DoctorAvailabilitySlot = { day: DoctorDayOfWeek; startTime: string; endTime: string };
export type DoctorLeave = { startDate: string; endDate: string; reason: string | null; createdAt: string };
export type DoctorBreak = { day: DoctorDayOfWeek; startTime: string; endTime: string };
export type DoctorAvailability = {
  doctorId: string;
  workingHours: Array<{ day: DoctorDayOfWeek; isOpen: boolean; startTime: string; endTime: string }>;
  breaks: DoctorBreak[];
  leaves: DoctorLeave[];
  slotDurationMinutes: number;
  bufferTimeMinutes: number;
  updatedAt: string;
};
export type ClinicDoctorSchedule = {
  doctorId: string;
  firstName: string;
  lastName: string;
  verificationStatus: DoctorOnboardingStatus;
  workingHours: Array<{ day: DoctorDayOfWeek; isOpen: boolean; startTime: string; endTime: string }>;
};
export type DoctorAvailabilitySlots = { doctorId: string; slots: DoctorAvailabilitySlot[] };
export type DoctorVerificationSummary = {
  doctorId: string;
  firstName: string;
  lastName: string;
  professionalTitle: string | null;
  verificationStatus: DoctorOnboardingStatus;
  updatedAt: string;
  consultationFee?: number | null;
};
export type ClinicDoctorSpecialization = {
  doctorId: string;
  firstName: string;
  lastName: string;
  verificationStatus: DoctorOnboardingStatus;
  specializations: string[];
};
export type DoctorConsultationFee = { doctorId: string; consultationFee: number | null; updatedAt: string };
export type DoctorFeeChangeRequest = { requestId: string; doctorId: string; doctorName?: string; currentFeeAtRequest: number | null; requestedFee: number; reason: string | null; status: 'PENDING' | 'APPROVED' | 'REJECTED'; reviewReason: string | null; requestedAt: string; reviewedAt: string | null };
export type SlotConfig = { slotDuration: number; bufferMinutes: number; consultationFee: number | null };
export type Slot = { day: string; startTime: string; endTime: string };
export type DoctorSummary = {
  id: string; userId: string; name: string; email: string; specializations: string[];
  verificationStatus: string; consultationFee: number | null; onboardingProgress: number;
};
export type DoctorDetail = {
  phone: string | null; yearsOfExperience: number | null; firstName: string; lastName: string;
  professionalTitle: string | null; qualification: string | null; registrationNumber: string | null;
  registrationAuthority: string | null; bio: string | null; specializations: string[]; procedures: string[];
  workingHours: WorkingHour[];
  documents: Array<{ documentType: string; status: string; rejectionReason?: string | null }>;
};
