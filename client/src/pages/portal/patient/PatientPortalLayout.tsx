import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BrandLockup } from '@/components/atoms/BrandLockup';
import { SideMark } from '@/components/molecules/NavItem';
import { sideLinkClass } from '@shared/utils/sideLinkClass';
import { PortalTopbar } from '@/components/organisms/PortalTopbar';
import { PortalTemplate } from '@/components/templates/PortalTemplate';
import { useLogout } from '@/features/auth/hooks/useLogout';
import { useAppSelector } from '@/store/hooks';
import { ConfirmedSignOutButton } from '@/components/organisms/ConfirmedSignOutButton';

const items = [
  { path: '/patient/dashboard', label: 'Overview' },
  { path: '/patient/clinics', label: 'Find care' },
  { path: '/patient/appointments', label: 'Appointments' },
  { path: '/patient/wallet', label: 'My wallet' },
  { path: '/patient/prescriptions', label: 'Prescriptions' },
  { path: '/patient/care-records', label: 'Follow-ups & plans' },
  // { path: '/patient/settings', label: 'Settings' },
];

export default function PatientPortalLayout() {
  const user = useAppSelector((state) => state.auth.user)!;
  const { pathname } = useLocation();
  const page = pathname.split('/')[2];
  const title = page === 'profile' ? 'My profile' : page === 'settings' ? 'Settings' : page === 'clinics' ? 'Find care' : page === 'appointments' ? 'My appointments' : page === 'wallet' ? 'My wallet' : page === 'prescriptions' ? 'My prescriptions' : page === 'care-records' ? 'Follow-ups and treatment plans' : 'Overview';
  const logout = useLogout();

  return (
    <PortalTemplate
      sidebar={(
        <aside className="sticky top-0 flex h-screen flex-col border-r border-border bg-surface-elevated px-4 pt-6 pb-4 max-md:static max-md:h-auto max-md:border-r-0 max-md:border-b max-md:pt-3 max-md:pb-2.5">
          <BrandLockup className="px-2 max-md:px-1" />
          <div className="mx-2 mt-9 mb-3 text-xs font-semibold tracking-wide text-text-muted max-md:hidden">{user.name.split(' ')[0]}'s WORKSPACE</div>
          {/* <div className="mx-2 truncate rounded-md border border-border bg-surface-elevated px-2.5 py-3 text-sm font-semibold text-text-primary max-md:hidden"></div> */}
          <nav aria-label="Patient navigation" className="mt-6 grid gap-1 max-md:mt-3 max-md:flex max-md:overflow-x-auto max-md:pb-1">
            {items.map((item) => (
              <NavLink key={item.path} to={item.path} className={({ isActive }) => `${sideLinkClass(isActive)} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus`}>
                {({ isActive }) => <><SideMark active={isActive} />{item.label}</>}
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto max-md:hidden"><ConfirmedSignOutButton className={`${sideLinkClass()} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus`} onSignOut={logout}><SideMark />Sign out</ConfirmedSignOutButton></div>
        </aside>
      )}
      topbar={<PortalTopbar title={title} userName={user.name.split(' ')[0]} userAvatar={user.avatar} profileTo="/patient/profile" profileHint="Update your personal information, change your password, and manage your account access." />}
    >
      <Outlet />
    </PortalTemplate>
  );
}
