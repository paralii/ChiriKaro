import { useState, type FormEvent } from 'react';
import { Button } from '@/components/atoms/Button';
import { Dialog, DialogAction } from '@/components/atoms/Dialog';
import { Input } from '@/components/atoms/Input';
import { Notices } from '@/components/molecules/Notices';
import { authService } from '@/features/auth/services/authService';
import { setUser } from '@/features/auth/store/authSlice';
import { useAction } from '@/shared/hooks/useAction';
import { normalizeEmail, validateEmail } from '@/shared/utils/validators';
import { useAppDispatch } from '@/store/hooks';
import { useCooldown } from '@/features/auth/hooks/useCooldown';

export function EmailChangeControl({ email, className = '' }: { email: string; className?: string }) {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'details' | 'verify'>('details');
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const { cooldown, start: startCooldown } = useCooldown();
  const { busy, error, message, setError, run } = useAction();

  const close = () => {
    if (busy) return;
    setOpen(false); setStep('details'); setNewEmail(''); setPassword(''); setCode(''); setError(''); startCooldown(0);
  };

  const requestCode = async (event: FormEvent) => {
    event.preventDefault();
    const normalized = normalizeEmail(newEmail);
    if (!validateEmail(normalized)) return setError('Enter a valid email address.');
    if (normalized === email.toLowerCase()) return setError('Enter an email address different from your current one.');
    const sent = await run(async () => {
      await authService.requestEmailChange({ newEmail: normalized, ...(password ? { currentPassword: password } : {}) });
      return true;
    }, { success: 'Verification code sent to your new email address.', fallback: 'Could not send the verification code.' });
    if (sent) { setNewEmail(normalized); setStep('verify'); startCooldown(30); }
  };

  const resend = async () => {
    const sent = await run(async () => {
      await authService.requestEmailChange({ newEmail, ...(password ? { currentPassword: password } : {}) });
      return true;
    }, { success: 'A new verification code was sent.', fallback: 'Could not resend the verification code.' });
    if (sent) { setCode(''); startCooldown(30); }
  };

  const verify = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit verification code.');
    const user = await run(async () => {
      const response = await authService.verifyEmailChange({ newEmail, code });
      if (!response.data) throw new Error('Updated account was not returned.');
      return response.data;
    }, { success: 'Your email address has been updated.', fallback: 'Could not verify this email address.' });
    if (user) { dispatch(setUser(user)); setOpen(false); setStep('details'); setNewEmail(''); setPassword(''); setCode(''); setError(''); startCooldown(0); }
  };

  return <>
    <div className={`grid content-start gap-1.5 rounded-lg bg-surface p-3.5 ${className}`}>
      <span className="text-xs font-semibold uppercase tracking-wide text-text-muted">Account email</span>
      <div className="flex min-h-11 items-center justify-between gap-3"><span className="break-all text-sm font-semibold text-text-primary">{email}</span><Button type="button" variant="secondary" size="xs" className="shrink-0" onClick={() => setOpen(true)}>Change</Button></div>
      <span className="text-xs text-text-muted">Used to sign in and receive account messages.</span>
    </div>
    <Dialog open={open} onClose={close} title={step === 'details' ? 'Change account email' : 'Verify your new email'} description={step === 'details' ? 'We’ll send a one-time code to the new address. Your current email stays active until verification.' : `Enter the 6-digit code sent to ${newEmail}. The code expires in 10 minutes.`} closeOnBackdrop={!busy} closeOnEscape={!busy} footer={<DialogAction variant="secondary" disabled={busy} onClick={close}>Cancel</DialogAction>}>
      <Notices error={error} message={step === 'verify' ? message : ''} />
      {step === 'details' ? <form onSubmit={(event) => void requestCode(event)} className="grid gap-4">
        <label className="grid gap-1.5 text-sm font-medium text-text-secondary">New email address<Input type="email" autoComplete="email" value={newEmail} maxLength={254} required onChange={(event) => setNewEmail(event.target.value)} placeholder="you@example.com" /></label>
        <label className="grid gap-1.5 text-sm font-medium text-text-secondary">Current password <span className="text-xs font-normal text-text-muted">Required for password accounts; leave blank for Google sign-in.</span><Input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <Button disabled={busy}>{busy ? 'Sending code…' : 'Send verification code'}</Button>
      </form> : <form onSubmit={(event) => void verify(event)} className="grid gap-4">
        <label className="grid gap-1.5 text-sm font-medium text-text-secondary">Verification code<Input inputMode="numeric" autoComplete="one-time-code" value={code} maxLength={6} required onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" /></label>
        <Button variant="ghost" type="button" disabled={busy || cooldown > 0} onClick={() => void resend()}>{busy ? 'Sending…' : cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}</Button>
        <Button variant="secondary" type="button" disabled={busy} onClick={() => { setStep('details'); setCode(''); }}>Use a different email</Button>
        <Button disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Verify and update email'}</Button>
      </form>}
    </Dialog>
  </>;
}
