import { useState, type FormEvent } from 'react';
import { Button } from '@components/atoms/Button';
import { Form } from '@components/atoms/Form';
import { Input } from '@components/atoms/Input';
import { SectionHeading } from '@components/molecules/SectionHeading';
import { Notice } from '@/components/atoms/Notice';
import { Notices } from '@components/molecules/Notices';
import { Dialog, DialogAction } from '@/components/atoms/Dialog';
import { useAction } from '@shared/hooks/useAction';
import { authService } from '@/features/auth/services/authService';
import { useAppSelector } from '@/store/hooks';
import { validatePassword } from '@shared/utils/validators';
import toast from 'react-hot-toast';

function PasswordField({ id, label, value, onChange, placeholder, autoComplete, visible, onToggle, minLength, maxLength, title }: {
  id: string; label: string; value: string; onChange: (value: string) => void; placeholder: string; autoComplete: string;
  visible: boolean; onToggle: () => void; minLength?: number; maxLength?: number; title?: string;
}) {
  return <div className="grid gap-2 text-sm font-medium text-text-secondary">
    <label htmlFor={id}>{label}</label>
    <div className="flex gap-2">
      <Input id={id} type={visible ? 'text' : 'password'} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} autoComplete={autoComplete} minLength={minLength} maxLength={maxLength} title={title} required />
      <button type="button" aria-controls={id} aria-pressed={visible} onClick={onToggle} className="min-h-11 shrink-0 rounded-md border border-border px-3 text-sm font-semibold text-text-secondary hover:bg-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{visible ? 'Hide' : 'Show'}</button>
    </div>
  </div>;
}

export function ChangePasswordForm({ mode = 'form' }: { mode?: 'form' | 'inline' }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const userId = useAppSelector((state) => state.auth.user?.id ?? '');
  const { busy, error, message, run } = useAction();

  const validateNew = () => {
    if (!validatePassword(next)) throw new Error('Use 8–128 characters with an uppercase letter, a number, and a special character. Spaces are not allowed.');
    if (next !== confirm) throw new Error('The new password and confirmation do not match.');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const changed = await run(async () => {
      validateNew();
      if (!userId) throw new Error('Your signed-in account could not be identified.');
      await authService.changePassword({ userId, currentPassword: current, newPassword: next });
      setCurrent(''); setNext(''); setConfirm('');
      return true;
    }, { success: 'Password changed successfully.', fallback: 'Could not update password.' });
    if (changed && mode === 'inline') {
      setDialogOpen(false);
      toast.success('Password changed successfully.');
    }
  };

  const passwordFields = <>
      {mode === 'inline' && dialogOpen ? error ? <Notice tone="error">{error}</Notice> : null : <Notices error={mode === 'form' ? error : ''} message={mode === 'form' ? message : ''} />}
      <PasswordField id="current-password" label="Current password" value={current} onChange={setCurrent} placeholder="Enter your current password" autoComplete="current-password" visible={showCurrent} onToggle={() => setShowCurrent((shown) => !shown)} />
      <PasswordField id="new-password" label="New password" value={next} onChange={setNext} placeholder="8+ characters, uppercase, number, symbol" autoComplete="new-password" visible={showNext} onToggle={() => setShowNext((shown) => !shown)} minLength={8} maxLength={128} title="Use 8–128 characters with an uppercase letter, a number, and a special character. Spaces are not allowed." />
      <p className="-mt-2 mb-0 rounded-lg bg-primary-soft/60 px-3 py-2 text-xs leading-relaxed text-text-secondary">Use 8–128 characters with an uppercase letter, a number, and a special character. Spaces aren’t allowed.</p>
      <PasswordField id="confirm-new-password" label="Confirm new password" value={confirm} onChange={setConfirm} placeholder="Enter the new password again" autoComplete="new-password" visible={showConfirm} onToggle={() => setShowConfirm((shown) => !shown)} maxLength={128} />
      <Button className="mt-1 justify-self-start" disabled={busy}>{busy ? 'Updating password…' : 'Change password'}</Button>
    </>;

  if (mode === 'inline') return <>
    <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
      <div><p className="m-0 text-sm font-semibold text-text-primary">Password</p><p className="mb-0 mt-0.5 text-xs text-text-muted">Update your password to keep your account secure.</p></div>
      <Button type="button" variant="secondary" size="sm" className="shrink-0" onClick={() => setDialogOpen(true)}>Change password</Button>
    </div>
    <Dialog open={dialogOpen} onClose={() => { if (!busy) setDialogOpen(false); }} title="Change your password" description="Confirm your current password, then choose a new one." closeOnBackdrop={!busy} closeOnEscape={!busy} footer={<DialogAction variant="secondary" disabled={busy} onClick={() => setDialogOpen(false)}>Cancel</DialogAction>}>
      <Form onSubmit={(event) => void submit(event)} className="max-w-none gap-4 p-0">{passwordFields}</Form>
    </Dialog>
  </>;

  return <>
    <SectionHeading title="Security" description="Confirm your current password before choosing a new one." />
    <Form onSubmit={(event) => void submit(event)} className="max-w-none gap-4 p-4 sm:p-5">
      {passwordFields}
    </Form>
  </>;
}
