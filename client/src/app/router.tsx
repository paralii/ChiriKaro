import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireClinicAdmin, RequireDoctor, RequirePatient, RequireStaff, RequireSuperAdmin } from '@/app/guards';
import HomePage from '@/pages/HomePage';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import GoogleAuthCallbackPage from '@/pages/auth/GoogleAuthCallbackPage';
import SuperAdminLoginPage from '@/pages/auth/SuperAdminLoginPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';
import AdminPortalLayout from '@/pages/portal/admin/AdminPortalLayout';
import AdminDashboardPage from '@/pages/portal/admin/AdminDashboardPage';
import AdminClinicsPage from '@/pages/portal/admin/AdminClinicsPage';
import AdminPatientsPage from '@/pages/portal/admin/AdminPatientsPage';
import AdminDoctorsPage from '@/pages/portal/admin/AdminDoctorsPage';
import ClinicPortalLayout from '@/pages/portal/clinic/ClinicPortalLayout';
import ClinicDashboardPage from '@/pages/portal/clinic/ClinicDashboardPage';
import ClinicProfilePage from '@/pages/portal/clinic/ClinicProfilePage';
import ClinicSetupPage from '@/pages/portal/clinic/ClinicSetupPage';
import ClinicDoctorReviewPage from '@/pages/portal/clinic/ClinicDoctorReviewPage';
import ClinicInvitationsPage from '@/pages/portal/clinic/ClinicInvitationsPage';
import AcceptInvitationPage from '@/pages/AcceptInvitationPage';
import TeamAccessPage from '@/pages/portal/TeamAccessPage';
import DoctorOnboardingPage from '@/pages/portal/doctor/DoctorOnboardingPage';
import DoctorAvailabilityPage from '@/pages/portal/doctor/DoctorAvailabilityPage';
import DoctorPortalLayout from '@/pages/portal/doctor/DoctorPortalLayout';
import PatientPortalLayout from '@/pages/portal/patient/PatientPortalLayout';
import PatientDashboardPage from '@/pages/portal/patient/PatientDashboardPage';
import PatientProfilePage from '@/pages/portal/patient/PatientProfilePage';
import PatientClinicsPage from '@/pages/portal/patient/PatientClinicsPage';
import PatientAppointmentsPage from '@/pages/portal/patient/PatientAppointmentsPage';
import PatientAppointmentDetailsPage from '@/pages/portal/patient/PatientAppointmentDetailsPage';
import PatientClinicProfilePage from '@/pages/portal/patient/PatientClinicProfilePage';
import PatientDoctorProfilePage from '@/pages/portal/patient/PatientDoctorProfilePage';
import PatientAppointmentReviewPage from '@/pages/portal/patient/PatientAppointmentReviewPage';
import PatientPrescriptionsPage from '@/pages/portal/patient/PatientPrescriptionsPage';
import PatientClinicalRecordsPage from '@/pages/portal/patient/PatientClinicalRecordsPage';
import PatientWalletPage from '@/pages/portal/patient/PatientWalletPage';
import ClinicQueuePage from '@/pages/portal/clinic/ClinicQueuePage';
// import ClinicRefundsPage from '@/pages/portal/clinic/ClinicRefundsPage';
import ClinicCancellationsPage from '@/pages/portal/clinic/ClinicCancellationsPage';
import ClinicTreatmentPlansPage from '@/pages/portal/clinic/ClinicTreatmentPlansPage';
import DoctorConsultationPage from '@/pages/portal/doctor/DoctorConsultationPage';
import BillingPage from '@/pages/portal/billing/BillingPage';
import StaffPortalLayout from '@/pages/portal/StaffPortalLayout';
import ProfilePage from '@/pages/portal/ProfilePage';
import SettingsPage from '@/pages/portal/SettingsPage';
import NotFoundPage from '@/pages/NotFoundPage';
import AdminRefundsPage from '@/pages/portal/admin/AdminRefundsPage';
import AdminWalletPage from '@/pages/portal/admin/AdminWalletPage';
// import AdminDisputesPage from '@/pages/portal/admin/AdminDisputesPage'; // Enable when dispute tracking is implemented.
// import AdminDisputeDetailPage from '@/pages/portal/admin/AdminDisputeDetailPage'; // Enable when dispute tracking is implemented.

export default function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/superadmin" element={<SuperAdminLoginPage />} />
      <Route path="/login/:role" element={<LoginPage />} />
      <Route path="/register/:role" element={<RegisterPage />} />
      <Route path="/auth/google/callback" element={<GoogleAuthCallbackPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />

      <Route element={<RequirePatient />}>
        <Route path="/patient" element={<PatientPortalLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<PatientDashboardPage />} />
          <Route path="clinics" element={<PatientClinicsPage />} />
          <Route path="clinics/:listingId" element={<PatientClinicProfilePage />} />
          <Route path="doctors/:listingId" element={<PatientDoctorProfilePage />} />
          <Route path="booking/review" element={<PatientAppointmentReviewPage />} />
          <Route path="appointments" element={<PatientAppointmentsPage />} />
          <Route path="appointments/:appointmentId" element={<PatientAppointmentDetailsPage />} />
          <Route path="wallet" element={<PatientWalletPage />} />
          <Route path="prescriptions" element={<PatientPrescriptionsPage />} />
          <Route path="care-records" element={<PatientClinicalRecordsPage />} />
          <Route path="queue" element={<Navigate to="/patient/dashboard" replace />} />
          <Route path="profile" element={<PatientProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route element={<RequireDoctor />}>
        <Route path="/doctor" element={<DoctorPortalLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DoctorOnboardingPage />} />
          <Route path="availability" element={<DoctorAvailabilityPage />} />
          <Route path="workspace" element={<TeamAccessPage />} />
          <Route path="queue" element={<ClinicQueuePage canRegister={false} />} />
          <Route path="consultations/new" element={<DoctorConsultationPage />} />
          <Route path="consultations/:consultationId" element={<DoctorConsultationPage />} />
          <Route path="transactions" element={<BillingPage role="DOCTOR" />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>
      <Route element={<RequireStaff />}>
        <Route path="/staff" element={<StaffPortalLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<TeamAccessPage />} />
          <Route path="queue" element={<ClinicQueuePage />} />
          <Route path="treatment-plans" element={<ClinicTreatmentPlansPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route element={<RequireClinicAdmin />}>
        <Route path="/clinic" element={<ClinicPortalLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<ClinicDashboardPage />} />
          <Route path="profile" element={<ClinicProfilePage />} />
          <Route path="setup" element={<ClinicSetupPage />} />
          <Route path="doctors" element={<ClinicInvitationsPage invitee="doctor" />} />
          <Route path="review-doctors" element={<ClinicDoctorReviewPage />} />
          <Route path="staff" element={<ClinicInvitationsPage invitee="staff" />} />
          <Route path="queue" element={<ClinicQueuePage />} />
          <Route path="treatment-plans" element={<ClinicTreatmentPlansPage />} />
          <Route path="billing" element={<BillingPage role="CLINIC_ADMIN" />} />
          {/* <Route path="refunds" element={<ClinicRefundsPage />} /> */}
          <Route path="cancellations" element={<ClinicCancellationsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route element={<RequireSuperAdmin />}>
        <Route path="/app" element={<AdminPortalLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="clinics" element={<AdminClinicsPage />} />
          <Route path="patients" element={<AdminPatientsPage />} />
          <Route path="doctors" element={<AdminDoctorsPage />} />
          <Route path="pending" element={<AdminClinicsPage pendingOnly />} />
          <Route path="billing" element={<BillingPage role="SUPER_ADMIN" />} />
          <Route path="refunds" element={<AdminRefundsPage />} />
          <Route path="wallet" element={<AdminWalletPage />} />
          {/* <Route path="disputes" element={<AdminDisputesPage />} /> */}
          {/* <Route path="disputes/:disputeId" element={<AdminDisputeDetailPage />} /> */}
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
