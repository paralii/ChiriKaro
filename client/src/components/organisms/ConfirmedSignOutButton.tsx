import { useState, type ReactNode } from 'react';
import { Dialog, DialogAction } from '@/components/atoms/Dialog';

export function ConfirmedSignOutButton({ onSignOut, className = '', children }: { onSignOut: () => Promise<void>; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    try { await onSignOut(); } finally { setBusy(false); setOpen(false); }
  };

  return <>
    <button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>
    <Dialog open={open} onClose={() => { if (!busy) setOpen(false); }} title="Sign out of ChiriKaro?" description="You will need to sign in again to access your workspace." variant="warning" closeOnBackdrop={!busy} closeOnEscape={!busy} footer={<>
      <DialogAction variant="secondary" disabled={busy} onClick={() => setOpen(false)}>Stay signed in</DialogAction>
      <DialogAction disabled={busy} onClick={() => void confirm()}>{busy ? 'Signing out…' : 'Sign out'}</DialogAction>
    </>}>
      <p className="m-0 text-sm text-text-secondary">Your account session will be ended on this device.</p>
    </Dialog>
  </>;
}
