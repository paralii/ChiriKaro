import { useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Dialog, DialogAction } from '@/components/atoms/Dialog';
import { Notices } from '@/components/molecules/Notices';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { PatientProfileForm } from '@/features/patient/components/PatientProfileForm';
import { PatientHealthRecordsSection } from '@/features/patient/components/PatientHealthRecordsSection';
import { patientService } from '@/features/patient/services/patientService';
import { profileAvatarService } from '@/features/auth/services/profileAvatarService';
import { useLogout } from '@/features/auth/hooks/useLogout';
import { setUser } from '@/features/auth/store/authSlice';
import { useAction } from '@/shared/hooks/useAction';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

export default function PatientProfilePage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user)!;
  const { busy, error, message, setError, run } = useAction();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const logout = useLogout();

  const save = async (name: string): Promise<boolean> => {
    const normalizedName = name.trim();
    if (normalizedName.length < 2 || normalizedName.length > 100) { setError('Name must be between 2 and 100 characters long.'); return false; }
    const profile = await run(async () => {
      const updated = await patientService.updateProfile({ name: normalizedName });
      dispatch(setUser({ ...user, name: updated.name, avatar: updated.avatar }));
      return updated;
    }, { success: 'Name updated.', fallback: 'Could not save your name.' });
    return Boolean(profile);
  };

  const uploadAvatar = (file: File) => {
    void run(async () => {
      const profile = await profileAvatarService.upload(file);
      dispatch(setUser(profile));
      return profile;
    }, { success: 'Profile picture updated.', fallback: 'Could not upload your profile picture.' });
  };

  const removeAvatar = () => {
    void run(async () => {
      const profile = await profileAvatarService.remove();
      dispatch(setUser(profile));
      return profile;
    }, { success: 'Profile picture removed.', fallback: 'Could not remove your profile picture.' });
  };

  const confirmLogout = async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    await logout();
    setLogoutBusy(false);
    setLogoutOpen(false);
  };

  return (
    <>
      <Notices error={error} message={message} />
      <div className="min-w-0 space-y-4 sm:space-y-5">
        <Card className="mt-0 min-w-0 overflow-hidden shadow-sm">
          <SectionHeading title="Personal information" description="Edit your name and manage the picture shown in your workspace." />
          <PatientProfileForm name={user.name} email={user.email} avatar={user.avatar} busy={busy} onSave={save} onUploadAvatar={uploadAvatar} onRemoveAvatar={removeAvatar} />
        </Card>

        <PatientHealthRecordsSection />

        <section aria-labelledby="account-actions-title" className="flex flex-col gap-3 rounded-xl border border-border bg-surface px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div><h2 id="account-actions-title" className="m-0 text-sm font-semibold text-text-primary">Account actions</h2><p className="mb-0 mt-0.5 text-xs text-text-muted">Sign out of ChiriKaro on this device.</p></div>
          <Button type="button" size="sm" variant="secondary" className="border-danger/25 text-danger hover:border-danger/50 hover:bg-danger-soft" onClick={() => setLogoutOpen(true)}>Sign out</Button>
        </section>
      </div>
      <Dialog open={logoutOpen} onClose={() => { if (!logoutBusy) setLogoutOpen(false); }} title="Sign out of ChiriKaro?" description="You will need to sign in again to access your patient portal." variant="warning" closeOnBackdrop={!logoutBusy} closeOnEscape={!logoutBusy} footer={<>
        <DialogAction variant="secondary" disabled={logoutBusy} onClick={() => setLogoutOpen(false)}>Stay signed in</DialogAction>
        <DialogAction disabled={logoutBusy} onClick={() => void confirmLogout()}>{logoutBusy ? 'Signing out…' : 'Sign out'}</DialogAction>
      </>}>
        <p className="m-0 text-sm text-text-secondary">Your account session will be ended on this device.</p>
      </Dialog>
    </>
  );
}
