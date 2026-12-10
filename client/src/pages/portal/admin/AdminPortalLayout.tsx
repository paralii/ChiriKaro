import { Outlet, useLocation } from 'react-router-dom';
import { PageHeading } from '@/components/molecules/PageHeading';
import { PortalSidebar } from '@/components/organisms/PortalSidebar';
import { PortalTopbar } from '@/components/organisms/PortalTopbar';
import { PortalTemplate } from '@/components/templates/PortalTemplate';
import { useLogout } from '@/features/auth/hooks/useLogout';
import { useAppSelector } from '@/store/hooks';

const items = [
  { path: 'dashboard', label: 'Overview' },
  { path: 'clinics', label: 'All clinics' },
  { path: 'patients', label: 'Patients' },
  { path: 'doctors', label: 'Doctors' },
  { path: 'pending', label: 'Pending review' },
  // { path: 'billing', label: 'Billing & settlement' },
  // { path: 'refunds', label: 'Refund oversight' },
  { path: 'wallet', label: 'Wallet oversight' },
  // { path: 'disputes', label: 'Disputes' }, // Hidden until dispute tracking is implemented.
  { path: 'profile', label: 'Profile settings' },
  { path: 'settings', label: 'Preferences' },
];

const titles: Record<string, string> = {
  dashboard: 'Overview',
  clinics: 'Clinic directory',
  patients: 'Patients',
  doctors: 'Doctor directory',
  pending: 'Pending clinics',
  billing: 'Billing & settlement',
  refunds: 'Refund oversight',
  wallet: 'Wallet oversight',
  // disputes: 'Disputes', // Hidden until dispute tracking is implemented.
  profile: 'Profile settings',
  settings: 'Preferences',
};

export default function AdminPortalLayout() {
  const user = useAppSelector((state) => state.auth.user)!;
  const pending = useAppSelector((state) => state.adminClinics.summary.pending);
  const { pathname } = useLocation();
  const section = pathname.split('/')[2] ?? 'dashboard';
  const title = titles[section] ?? 'Overview';
  const logout = useLogout();

  return (
    <PortalTemplate
      sidebar={<PortalSidebar role="SUPER_ADMIN" items={items} pendingCount={pending} onLogout={logout} />}
      topbar={<PortalTopbar title={title} userName={user.name} userAvatar={user.avatar} profileTo="/app/profile" profileHint="Update your account email and password." />}
    >
      <PageHeading eyebrow="Super admin workspace" title={title} />
      {section === 'billing' ? <p className="mb-4 max-w-4xl text-sm text-text-secondary">Track captured appointment payments, refund review flags, and clinic payouts. Create manual settlements from eligible payments and record payout outcomes.</p> : null}
      <Outlet />
    </PortalTemplate>
  );
}
