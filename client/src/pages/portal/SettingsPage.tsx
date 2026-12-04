import { useEffect, useState } from 'react';
import { Card } from '@/components/atoms/Card';
import { EmptyState } from '@/components/molecules/EmptyState';
import { Notices } from '@/components/molecules/Notices';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { notificationPreferenceService, type NotificationPreferences } from '@/features/notifications/services/notificationPreferenceService';
import { useAction } from '@/shared/hooks/useAction';
import { useAppSelector } from '@/store/hooks';
import { ProfileForm } from '@/features/auth/components/ProfileForm';
import { ChangePasswordForm } from '@/features/auth/components/ChangePasswordForm';
import { roleLabels } from '@/shared/constants/roles';
import { LoadingState } from '@/components/molecules/LoadingState';
import { ErrorState } from '@/components/molecules/ErrorState';

const labels: Array<{ key: keyof NotificationPreferences; title: string; description: string }> = [
  { key: 'queueUpdates', title: 'Queue updates', description: 'Queue check-in, turn, and status changes.' },
  { key: 'refundUpdates', title: 'Refund updates', description: 'Refund requests, clinic decisions, and processing outcomes.' },
  { key: 'accountUpdates', title: 'Account updates', description: 'Security and other important account notifications.' },
];

export default function SettingsPage() {
  const user = useAppSelector((state) => state.auth.user)!;
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const { busy, error, message, run } = useAction();
  useEffect(() => { void run(async () => setPreferences(await notificationPreferenceService.get()), { fallback: 'Could not load settings.' }); }, [run]);
  const toggle = (key: keyof NotificationPreferences) => {
    if (!preferences) return;
    const next = { [key]: !preferences[key] };
    void run(async () => { const saved = await notificationPreferenceService.update(next); setPreferences(saved); }, { success: 'Notification preference saved.', fallback: 'Could not save this preference.' });
  };
  return <>
    <Notices error={error} message={message} />
    <Card className="overflow-hidden">
      <SectionHeading title="Notification preferences" description="Choose which in-app updates appear in your notification panel." />
      {error && !preferences ? <ErrorState message={error} onRetry={() => void run(async () => setPreferences(await notificationPreferenceService.get()), { fallback: 'Could not load settings.' })} /> : !preferences && busy ? <LoadingState label="Loading settings…" /> : preferences ? <div className="divide-y divide-border px-4 sm:px-5">
        {labels.map((item) => <label key={item.key} className="flex cursor-pointer items-center justify-between gap-5 py-4">
          <span><strong className="block text-sm font-semibold text-text-primary">{item.title}</strong><span className="mt-1 block text-sm text-text-muted">{item.description}</span></span>
          <input type="checkbox" checked={preferences[item.key]} disabled={busy} onChange={() => toggle(item.key)} className="size-5 accent-primary" aria-label={item.title} />
        </label>)}
      </div> : <EmptyState>Settings are unavailable.</EmptyState>}
    </Card>
    <Card className="overflow-hidden">
      <SectionHeading title="Account and security" description="Manage the sign-in email and password for this account." />
      <ProfileForm name={user.name} email={user.email} roleLabel={roleLabels[user.role]} />
      <div className="px-4 pb-5 sm:px-5"><ChangePasswordForm mode="inline" /></div>
    </Card>
    <Card className="overflow-hidden">
      <SectionHeading title="About these settings" description="Preferences apply to future notifications and do not delete notification history." />
    </Card>
  </>;
}
