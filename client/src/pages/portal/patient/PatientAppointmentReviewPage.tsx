import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Badge } from '@/components/atoms/Badge';
import { AuthenticatedAvatar } from '@/components/atoms/AuthenticatedAvatar';
import { Notice } from '@/components/atoms/Notice';
import { PageHeading } from '@/components/molecules/PageHeading';
import { SectionHeading } from '@/components/molecules/SectionHeading';
// import { PatientBookingSteps } from '@/features/patient/components/PatientBookingSteps';
import { appointmentService, type BookingStatus } from '@/features/patient/services/appointmentService';
import { publicDirectoryService } from '@/features/patient/services/publicDirectoryService';
import { billingService } from '@/features/billing/services/billingService';
import { getErrorMessage } from '@/shared/lib/http';
import { useAppSelector } from '@/store/hooks';
import type { PublicDoctorProfile } from '@/shared/types';
import type { RazorpayCheckoutOptions } from './PatientAppointmentDetailsPage';

declare global { interface Window { Razorpay?: new (options: RazorpayCheckoutOptions) => { open: () => void }; } }

type Selection = { listingId: string; date: string; startsAt: string };
const formatDate = (date: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
const formatCurrency = (amount: number, currency: string) => new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(amount);
const loadCheckout = () => new Promise<void>((resolve, reject) => {
  if (window.Razorpay) { resolve(); return; }
  const script = document.createElement('script'); script.src = 'https://checkout.razorpay.com/v1/checkout.js'; script.onload = () => resolve(); script.onerror = () => reject(new Error('Payment checkout could not be loaded.')); document.body.appendChild(script);
});
const waitForConfirmation = async (intentId: string, initial: BookingStatus) => {
  let status = initial;
  for (let attempt = 0; attempt < 15 && status.paymentStatus === 'PROCESSING'; attempt += 1) {
    await new Promise((resolve) => window.setTimeout(resolve, 1000));
    status = await appointmentService.getBookingPaymentStatus(intentId);
  }
  return status;
};

export default function PatientAppointmentReviewPage() {
  const location = useLocation();
  const selection = location.state as Selection | null;
  const patient = useAppSelector((state) => state.auth.user);
  const [profile, setProfile] = useState<PublicDoctorProfile | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [walletCurrency, setWalletCurrency] = useState('INR');
  const [walletAsOf, setWalletAsOf] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'RAZORPAY' | 'WALLET'>('RAZORPAY');
  const [slot, setSlot] = useState<{ localStartTime: string; localEndTime: string; timeZone: string } | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [success, setSuccess] = useState(false);
  const [confirmedAppointmentId, setConfirmedAppointmentId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!selection?.listingId || !selection.date || !selection.startsAt) return () => { active = false; };
    void Promise.all([publicDirectoryService.doctorProfile(selection.listingId), publicDirectoryService.availability(selection.listingId, selection.date)]).then(([doctor, availability]) => {
      if (!active) return;
      setProfile(doctor);
      const selectedSlot = availability.slots.find((item) => item.startAt === selection.startsAt);
      setSlot(selectedSlot ? { ...selectedSlot, timeZone: availability.clinicTimeZone } : null);
    }).catch((reason: unknown) => { if (active) setError(getErrorMessage(reason, 'Could not refresh this appointment selection.')); });
    return () => { active = false; };
  }, [selection?.listingId, selection?.date, selection?.startsAt]);

  useEffect(() => { void billingService.patientWallet().then((wallet) => { setWalletBalance(wallet.balance.availableMinor); setWalletCurrency(wallet.balance.currency); setWalletAsOf(wallet.balance.asOf); }).catch(() => setWalletBalance(null)); }, []);

  const feeMinor = profile ? Math.round(profile.consultationFee * 100) : null;
  const walletShortfall = walletBalance !== null && feeMinor !== null && walletBalance < feeMinor;
  const walletRemainder = walletBalance !== null && feeMinor !== null ? walletBalance - feeMinor : null;
  const clinicAddress = profile ? [profile.clinic.address, profile.clinic.city, profile.clinic.state, profile.clinic.pincode].filter(Boolean).join(', ') : '';

  const confirm = async () => {
    if (!selection || !profile || !slot || !patient) return;
    setBusy(true); setError('');
    try {
      const key = crypto.randomUUID();
      const order = await appointmentService.createBookingPaymentOrder({ listingId: selection.listingId, date: selection.date, startsAt: selection.startsAt, paymentMethod }, key);
      let appointmentId: string | null = null;
      if (paymentMethod === 'WALLET' || ('mode' in order && order.mode === 'WALLET')) {
        const initialStatus: BookingStatus = 'mode' in order
          ? order.appointmentStatus
            ? { bookingIntentId: order.bookingIntentId, paymentStatus: order.paymentStatus ?? order.status, appointmentStatus: order.appointmentStatus, appointmentId: order.appointmentId ?? null, reviewRequired: order.reviewRequired ?? false, reviewReason: order.reviewReason ?? null }
            : await appointmentService.getBookingPaymentStatus(order.bookingIntentId)
          : order;
        const status = await waitForConfirmation(order.bookingIntentId, initialStatus);
        if (status.appointmentStatus !== 'CONFIRMED' || !status.appointmentId) throw new Error(status.reviewReason || 'Wallet payment could not confirm this appointment. Check My Appointments before retrying.');
        appointmentId = status.appointmentId;
      } else if ('mode' in order && order.mode === 'MOCK') {
        const status = await appointmentService.confirmTestBookingPayment(order.bookingIntentId);
        if (status.appointmentStatus !== 'CONFIRMED' || !status.appointmentId) throw new Error(status.reviewReason || 'Payment has not been confirmed.');
        appointmentId = status.appointmentId;
      } else {
        if (!('mode' in order)) throw new Error('Secure payment order was not returned.');
        await loadCheckout();
        if (!window.Razorpay) throw new Error('Payment checkout is unavailable.');
        const verified = await new Promise<{ razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }>((resolve, reject) => {
          const checkout = new window.Razorpay!({ key: order.keyId, amount: order.amountMinor, currency: order.currency, order_id: order.orderId, name: profile.clinic.name, description: `Appointment with ${profile.name}`, handler: (payload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => resolve(payload), modal: { ondismiss: () => reject(new Error('Payment was not completed. No appointment has been created.')) } });
          checkout.open();
        });
        const status = await waitForConfirmation(order.bookingIntentId, await appointmentService.verifyBookingPayment(order.bookingIntentId, verified));
        if (status.appointmentStatus !== 'CONFIRMED' || !status.appointmentId) throw new Error(status.reviewReason || 'Payment is not yet confirmed. Check My Appointments before retrying.');
        appointmentId = status.appointmentId;
      }
      setConfirmedAppointmentId(appointmentId);
      setSuccess(true);
    } catch (reason) { setError(getErrorMessage(reason, 'Payment could not be completed. No appointment is confirmed.')); }
    finally { setBusy(false); }
  };

  if (!selection) return <Card><Notice tone="warning">Choose an available time from Find Care to review your appointment.</Notice><Link to="/patient/clinics"><Button>Find care</Button></Link></Card>;
  return <div className="min-w-0 space-y-4 overflow-x-clip sm:space-y-5">
    <header className="rounded-xl border border-border bg-surface-elevated p-4 shadow-sm sm:px-5 sm:py-4"><PageHeading eyebrow="BOOK AN APPOINTMENT" title="Review your booking" /><p className="-mt-4 mb-0 text-sm text-text-secondary">Check your visit details and payment before confirming.</p></header>
    {/* <PatientBookingSteps current="review" /> */}
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(17rem,0.85fr)]">
      <Card className="mt-0 min-w-0 overflow-hidden shadow-sm"><SectionHeading title="Appointment summary" description="Your selected visit details." />
        <div className="p-4 sm:p-5">
          <div className="rounded-lg bg-primary-soft p-4"><p className="m-0 text-xs font-semibold uppercase tracking-wide text-primary-hover">{profile?.clinic.name ?? 'Loading clinic…'}</p><h2 className="mb-0 mt-1 text-lg font-semibold text-text-primary">{profile?.name ?? 'Loading doctor…'}</h2><p className="mb-0 mt-2 text-sm font-medium text-text-secondary">{formatDate(selection.date)} <span className="px-1 text-border-strong">·</span> {slot ? `${slot.localStartTime}–${slot.localEndTime}` : 'Checking time…'}</p>{slot ? <p className="mb-0 mt-1 text-xs text-text-muted">Clinic time: {slot.timeZone}</p> : null}</div>
        </div>
        <section aria-labelledby="review-doctor-heading" className="border-t border-border px-4 py-4 sm:px-5"><h3 id="review-doctor-heading" className="mb-3 mt-0 text-sm font-semibold text-text-primary">Doctor and clinic</h3>
          {profile ? <div className="flex min-w-0 gap-3 sm:gap-4"><AuthenticatedAvatar avatar={profile.avatar} alt={`${profile.name} profile`} className="size-14 shrink-0 rounded-full border border-border object-cover" fallback={<span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-primary-soft text-lg font-semibold text-primary-hover">{profile.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('')}</span>} />
            <div className="min-w-0 flex-1"><p className="m-0 font-semibold text-text-primary">{profile.professionalTitle ? `${profile.professionalTitle} ` : ''}{profile.name}</p>{profile.specializations.length ? <div className="mt-2 flex flex-wrap gap-2">{profile.specializations.map((item) => <Badge key={item} tone="pill">{item}</Badge>)}</div> : null}
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs font-semibold uppercase text-text-muted">Qualifications</dt><dd className="m-0 mt-1 text-text-secondary">{profile.qualifications.length ? profile.qualifications.join(', ') : 'Not provided'}</dd></div><div><dt className="text-xs font-semibold uppercase text-text-muted">Experience</dt><dd className="m-0 mt-1 text-text-secondary">{profile.yearsOfExperience === null ? 'Not provided' : `${profile.yearsOfExperience} years`}</dd></div></dl>
            </div></div> : <p className="m-0 text-sm text-text-muted">Loading doctor…</p>}
          {profile ? <div className="mt-4 rounded-lg bg-surface p-3 text-sm"><p className="m-0 font-semibold text-text-primary">{profile.clinic.name}</p><p className="mb-0 mt-1 text-text-secondary">{clinicAddress || 'Location details unavailable'}</p>{profile.clinic.phone ? <a className="mt-2 inline-flex min-h-9 items-center font-semibold text-primary-hover underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" href={`tel:${profile.clinic.phone}`}>Call clinic: {profile.clinic.phone}</a> : <p className="mb-0 mt-2 text-text-muted">Phone number unavailable</p>}</div> : null}
        </section>
      </Card>
      <Card className="mt-0 min-w-0 overflow-hidden shadow-sm"><SectionHeading title="Payment" description="Select how you’d like to pay." />
        <div className="grid gap-4 p-4 sm:p-5"><div className="flex items-end justify-between gap-3 border-b border-border pb-4"><div><p className="m-0 text-sm font-medium text-text-secondary">Consultation fee</p><p className="mb-0 mt-1 text-xs text-text-muted">No additional charges are listed.</p></div><strong className="text-xl font-semibold text-text-primary">{profile ? formatCurrency(profile.consultationFee, profile.currency) : '—'}</strong></div>
          <fieldset className="grid gap-2 border-0 p-0"><legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">Payment method</legend>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-surface p-3 text-sm"><input className="mt-1" type="radio" name="paymentMethod" value="RAZORPAY" checked={paymentMethod === 'RAZORPAY'} onChange={() => setPaymentMethod('RAZORPAY')} /><span><strong className="block">Razorpay</strong><span className="text-xs text-text-muted">Card, UPI and other available methods</span></span></label>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-surface p-3 text-sm"><input className="mt-1" type="radio" name="paymentMethod" value="WALLET" checked={paymentMethod === 'WALLET'} onChange={() => setPaymentMethod('WALLET')} /><span className="min-w-0 flex-1"><strong className="block">Patient wallet</strong><span className="mt-1 block text-xs text-text-muted">Available: {walletBalance === null ? 'Balance unavailable' : formatCurrency(walletBalance / 100, walletCurrency)}</span>{walletAsOf ? <span className="mt-1 block text-xs text-text-muted">Updated {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(walletAsOf))}</span> : null}{walletRemainder !== null && feeMinor !== null ? <span className="mt-1 block text-xs font-medium text-text-secondary">{walletShortfall ? `Short by ${formatCurrency(Math.abs(walletRemainder) / 100, walletCurrency)}` : `After payment: ${formatCurrency(walletRemainder / 100, walletCurrency)}`}</span> : null}</span></label>
          </fieldset>
          {paymentMethod === 'WALLET' && walletShortfall ? <Notice tone="warning" className="mb-0">Balance is below the fee. Add money to your wallet or choose Razorpay.</Notice> : null}
          <div className="rounded-lg border border-border bg-surface p-3 text-sm"><p className="m-0 text-xs font-semibold uppercase tracking-wide text-text-muted">Booking for</p><p className="mb-0 mt-1 font-medium text-text-primary">{patient?.name ?? 'Patient name unavailable'}</p><p className="mb-0 mt-0.5 text-text-secondary">{patient?.email ?? 'Email unavailable'}</p></div>
        </div>
      </Card>
    </div>
    {error ? <Notice tone="error" className="mb-0">{error}</Notice> : null}
    {success ? <Notice tone="success" className="mb-0">Payment verified and appointment confirmed.</Notice> : null}
    {slot === null && profile ? <Notice tone="warning" className="mb-0">This time is no longer available. Return to Find Care and choose another slot.</Notice> : null}
    <footer className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-elevated/95 px-4 py-3 shadow-[0_-6px_20px_rgba(15,23,42,0.06)] backdrop-blur sm:-mx-5 sm:px-5"><Link to="/patient/clinics" className="text-sm font-semibold text-primary-hover underline-offset-4 hover:underline">← Back to Find care</Link><div className="flex items-center gap-3">{profile ? <span className="hidden text-sm text-text-muted sm:inline">Due now <strong className="text-text-primary">{formatCurrency(profile.consultationFee, profile.currency)}</strong></span> : null}{success ? <Link to={confirmedAppointmentId ? `/patient/appointments/${encodeURIComponent(confirmedAppointmentId)}` : '/patient/appointments'}><Button>View appointment</Button></Link> : <Button disabled={busy || !profile || !slot || (paymentMethod === 'WALLET' && (walletBalance === null || walletShortfall))} onClick={() => void confirm()}>{busy ? 'Processing payment…' : paymentMethod === 'WALLET' ? 'Confirm with wallet' : 'Confirm and pay'}</Button>}</div></footer>
  </div>;
}
