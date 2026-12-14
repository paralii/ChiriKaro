import { Link } from 'react-router-dom';
import { NotificationPanel } from '@/components/organisms/NotificationPanel';
import { AuthenticatedAvatar } from '@/components/atoms/AuthenticatedAvatar';

export function PortalTopbar({ title, userName, userAvatar, profileTo, profileHint }: { title: string; userName: string; userAvatar?: string | null; profileTo?: string; profileHint?: string }) {
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  return (
    <header className="flex min-h-14 items-center justify-between gap-3 border-b border-border bg-surface-elevated px-4 sm:px-6 lg:px-8">
      <div className="min-w-0 truncate text-sm text-text-secondary"><span className="hidden text-text-muted sm:inline">ChiriKaro <span className="px-2 text-border-strong">/</span></span>{title}</div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <span className="mr-1 hidden text-xs text-text-muted lg:inline">{today}</span>
        <NotificationPanel />
        {profileTo ? <div className="group relative flex items-center sm:gap-1">
          <Link aria-label="Open profile" aria-describedby="profile-help" to={profileTo} className="grid size-9 place-items-center overflow-hidden rounded-full bg-primary-soft text-sm font-bold text-primary-hover transition-colors duration-interactive hover:bg-primary hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{userAvatar ? <AuthenticatedAvatar avatar={userAvatar} alt="" className="size-full object-cover" fallback={userName.slice(0, 1).toUpperCase()} /> : userName.slice(0, 1).toUpperCase()}</Link>
          <Link to={profileTo} className="max-w-28 truncate rounded-sm text-sm font-semibold text-text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:max-w-40">{userName}</Link>
          <div id="profile-help" role="tooltip" className="invisible pointer-events-none absolute top-full right-0 z-50 mt-2 w-64 translate-y-1 rounded-lg border border-border bg-surface-elevated p-3 opacity-0 shadow-lg transition-[opacity,transform,visibility] duration-interactive group-hover:visible group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100">
            <p className="m-0 text-sm font-semibold text-text-primary">Manage your profile</p>
            <p className="mb-2 mt-1 text-xs leading-relaxed text-text-secondary">{profileHint ?? 'View and update your account information and settings.'}</p>
          </div>
        </div> : <><span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary-hover">{userName.slice(0, 1).toUpperCase()}</span><span className="max-w-28 truncate text-sm font-semibold text-text-primary sm:max-w-40">{userName}</span></>}
      </div>
    </header>
  );
}
