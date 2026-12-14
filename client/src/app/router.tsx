import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import {
  RequireClinicAdmin,
  RequireDoctor,
  RequirePatient,
  RequireStaff,
  RequireSuperAdmin,
} from "@/app/guards";
import { LoadingState } from "@/components/molecules/LoadingState";

const HomePage = lazy(() => import("@/pages/HomePage"));
const LoginPage = lazy(() => import("@/pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/auth/RegisterPage"));
const GoogleAuthCallbackPage = lazy(
  () => import("@/pages/auth/GoogleAuthCallbackPage"),
);
const SuperAdminLoginPage = lazy(
  () => import("@/pages/auth/SuperAdminLoginPage"),
);
const ForgotPasswordPage = lazy(
  () => import("@/pages/auth/ForgotPasswordPage"),
);
const ResetPasswordPage = lazy(() => import("@/pages/auth/ResetPasswordPage"));
const AcceptInvitationPage = lazy(() => import("@/pages/AcceptInvitationPage"));
const AdminPortalLayout = lazy(
  () => import("@/pages/portal/admin/AdminPortalLayout"),
);
const AdminDashboardPage = lazy(
  () => import("@/pages/portal/admin/AdminDashboardPage"),
);
const AdminClinicsPage = lazy(
  () => import("@/pages/portal/admin/AdminClinicsPage"),
);
const AdminPatientsPage = lazy(
  () => import("@/pages/portal/admin/AdminPatientsPage"),
);
const AdminDoctorsPage = lazy(
  () => import("@/pages/portal/admin/AdminDoctorsPage"),
);
const AdminRefundsPage = lazy(
  () => import("@/pages/portal/admin/AdminRefundsPage"),
);
const AdminWalletPage = lazy(
  () => import("@/pages/portal/admin/AdminWalletPage"),
);
const ClinicPortalLayout = lazy(
  () => import("@/pages/portal/clinic/ClinicPortalLayout"),
);
const ClinicDashboardPage = lazy(
  () => import("@/pages/portal/clinic/ClinicDashboardPage"),
);
const ClinicProfilePage = lazy(
  () => import("@/pages/portal/clinic/ClinicProfilePage"),
);
const ClinicSetupPage = lazy(
  () => import("@/pages/portal/clinic/ClinicSetupPage"),
);
const ClinicDoctorReviewPage = lazy(
  () => import("@/pages/portal/clinic/ClinicDoctorReviewPage"),
);
const ClinicInvitationsPage = lazy(
  () => import("@/pages/portal/clinic/ClinicInvitationsPage"),
);
const ClinicQueuePage = lazy(
  () => import("@/pages/portal/clinic/ClinicQueuePage"),
);
const ClinicCancellationsPage = lazy(
  () => import("@/pages/portal/clinic/ClinicCancellationsPage"),
);
const ClinicTreatmentPlansPage = lazy(
  () => import("@/pages/portal/clinic/ClinicTreatmentPlansPage"),
);
const TeamAccessPage = lazy(() => import("@/pages/portal/TeamAccessPage"));
const DoctorOnboardingPage = lazy(
  () => import("@/pages/portal/doctor/DoctorOnboardingPage"),
);
const DoctorAvailabilityPage = lazy(
  () => import("@/pages/portal/doctor/DoctorAvailabilityPage"),
);
const DoctorPortalLayout = lazy(
  () => import("@/pages/portal/doctor/DoctorPortalLayout"),
);
const DoctorConsultationPage = lazy(
  () => import("@/pages/portal/doctor/DoctorConsultationPage"),
);
const PatientPortalLayout = lazy(
  () => import("@/pages/portal/patient/PatientPortalLayout"),
);
const PatientDashboardPage = lazy(
  () => import("@/pages/portal/patient/PatientDashboardPage"),
);
const PatientProfilePage = lazy(
  () => import("@/pages/portal/patient/PatientProfilePage"),
);
const PatientClinicsPage = lazy(
  () => import("@/pages/portal/patient/PatientClinicsPage"),
);
const PatientAppointmentsPage = lazy(
  () => import("@/pages/portal/patient/PatientAppointmentsPage"),
);
const PatientAppointmentDetailsPage = lazy(
  () => import("@/pages/portal/patient/PatientAppointmentDetailsPage"),
);
const PatientClinicProfilePage = lazy(
  () => import("@/pages/portal/patient/PatientClinicProfilePage"),
);
const PatientDoctorProfilePage = lazy(
  () => import("@/pages/portal/patient/PatientDoctorProfilePage"),
);
const PatientAppointmentReviewPage = lazy(
  () => import("@/pages/portal/patient/PatientAppointmentReviewPage"),
);
const PatientPrescriptionsPage = lazy(
  () => import("@/pages/portal/patient/PatientPrescriptionsPage"),
);
const PatientClinicalRecordsPage = lazy(
  () => import("@/pages/portal/patient/PatientClinicalRecordsPage"),
);
const PatientWalletPage = lazy(
  () => import("@/pages/portal/patient/PatientWalletPage"),
);
const BillingPage = lazy(() => import("@/pages/portal/billing/BillingPage"));
const StaffPortalLayout = lazy(
  () => import("@/pages/portal/StaffPortalLayout"),
);
const ProfilePage = lazy(() => import("@/pages/portal/ProfilePage"));
const SettingsPage = lazy(() => import("@/pages/portal/SettingsPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));

export default function AppRouter() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-[60vh] place-items-center px-4 py-12">
          <div className="w-full max-w-sm rounded-xl border border-border bg-surface-elevated p-8 text-center shadow-md">
            <div
              aria-hidden="true"
              className="mx-auto mb-5 grid size-14 place-items-center rounded-full bg-primary-soft"
            >
              <span className="size-7 animate-spin rounded-full border-[3px] border-primary/20 border-t-primary" />
            </div>
            <h1 className="mb-1 text-lg font-semibold text-text-primary">
              Getting things ready
            </h1>
            <p className="mb-4 text-sm text-text-muted">
              Your page will be here in just a moment.
            </p>
            <LoadingState label="Loading your page…" />
          </div>
        </main>
      }
    >
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/superadmin" element={<SuperAdminLoginPage />} />
        <Route path="/login/:role" element={<LoginPage />} />
        <Route path="/register/:role" element={<RegisterPage />} />
        <Route
          path="/auth/google/callback"
          element={<GoogleAuthCallbackPage />}
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/accept-invitation" element={<AcceptInvitationPage />} />

        <Route element={<RequirePatient />}>
          <Route path="/patient" element={<PatientPortalLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<PatientDashboardPage />} />
            <Route path="clinics" element={<PatientClinicsPage />} />
            <Route
              path="clinics/:listingId"
              element={<PatientClinicProfilePage />}
            />
            <Route
              path="doctors/:listingId"
              element={<PatientDoctorProfilePage />}
            />
            <Route
              path="booking/review"
              element={<PatientAppointmentReviewPage />}
            />
            <Route path="appointments" element={<PatientAppointmentsPage />} />
            <Route
              path="appointments/:appointmentId"
              element={<PatientAppointmentDetailsPage />}
            />
            <Route path="wallet" element={<PatientWalletPage />} />
            <Route
              path="prescriptions"
              element={<PatientPrescriptionsPage />}
            />
            <Route
              path="care-records"
              element={<PatientClinicalRecordsPage />}
            />
            <Route
              path="queue"
              element={<Navigate to="/patient/dashboard" replace />}
            />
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
            <Route
              path="queue"
              element={<ClinicQueuePage canRegister={false} />}
            />
            <Route
              path="consultations/new"
              element={<DoctorConsultationPage />}
            />
            <Route
              path="consultations/:consultationId"
              element={<DoctorConsultationPage />}
            />
            <Route
              path="transactions"
              element={<BillingPage role="DOCTOR" />}
            />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route element={<RequireStaff />}>
          <Route path="/staff" element={<StaffPortalLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<TeamAccessPage />} />
            <Route path="queue" element={<ClinicQueuePage />} />
            <Route
              path="treatment-plans"
              element={<ClinicTreatmentPlansPage />}
            />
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
            <Route
              path="doctors"
              element={<ClinicInvitationsPage invitee="doctor" />}
            />
            <Route path="review-doctors" element={<ClinicDoctorReviewPage />} />
            <Route
              path="staff"
              element={<ClinicInvitationsPage invitee="staff" />}
            />
            <Route path="queue" element={<ClinicQueuePage />} />
            <Route
              path="treatment-plans"
              element={<ClinicTreatmentPlansPage />}
            />
            <Route
              path="billing"
              element={<BillingPage role="CLINIC_ADMIN" />}
            />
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
            <Route
              path="billing"
              element={<BillingPage role="SUPER_ADMIN" />}
            />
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
    </Suspense>
  );
}
