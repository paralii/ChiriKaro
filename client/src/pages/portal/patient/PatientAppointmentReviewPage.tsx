import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Notice } from '@/components/atoms/Notice';
import { PageHeading } from '@/components/molecules/PageHeading';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { appointmentService, type BookingStatus } from '@/features/patient/services/appointmentService';
import { publicDirectoryService } from '@/features/patient/services/publicDirectoryService';
import { billingService } from '@/features/billing/services/billingService';
import { getErrorMessage } from '@/shared/lib/http';
import { useAppSelector } from '@/store/hooks';
import type { PublicDoctorProfile } from '@/shared/types';
import type { RazorpayCheckoutOptions } from './PatientAppointmentDetailsPage';

declare global { interface Window { Razorpay?: new (options: RazorpayCheckoutOptions) => { open: () => void }; } }

type Selection = { listingId: string; date: string; startsAt: string };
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
  const [paymentMethod, setPaymentMethod] = useState<'RAZORPAY' | 'WALLET'>('RAZORPAY');
  const [slot, setSlot] = useState<{ localStartTime: string; localEndTime: string } | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    if (!selection?.listingId || !selection.date || !selection.startsAt) return () => { active = false; };
    void Promise.all([publicDirectoryService.doctorProfile(selection.listingId), publicDirectoryService.availability(selection.listingId, selection.date)]).then(([doctor, availability]) => {
      if (!active) return;
      setProfile(doctor); setSlot(availability.slots.find((item) => item.startAt === selection.startsAt) ?? null);
    }).catch((reason: unknown) => { if (active) setError(getErrorMessage(reason, 'Could not refresh this appointment selection.')); });
    return () => { active = false; };
  }, [selection?.listingId, selection?.date, selection?.startsAt]);

  useEffect(() => { void billingService.patientWallet().then((wallet) => setWalletBalance(wallet.balance.availableMinor)).catch(() => setWalletBalance(null)); }, []);

  const confirm = async () => {
    if (!selection || !profile || !slot || !patient) return;
    setBusy(true); setError('');
    try {
      const key = crypto.randomUUID();
      const order = await appointmentService.createBookingPaymentOrder({ listingId: selection.listingId, date: selection.date, startsAt: selection.startsAt, paymentMethod }, key);
      if (paymentMethod === 'WALLET' || ('mode' in order && order.mode === 'WALLET')) {
        const initialStatus: BookingStatus = 'mode' in order
          ? order.appointmentStatus
            ? { bookingIntentId: order.bookingIntentId, paymentStatus: order.paymentStatus ?? order.status, appointmentStatus: order.appointmentStatus, appointmentId: order.appointmentId ?? null, reviewRequired: order.reviewRequired ?? false, reviewReason: order.reviewReason ?? null }
            : await appointmentService.getBookingPaymentStatus(order.bookingIntentId)
          : order;
        const status = await waitForConfirmation(order.bookingIntentId, initialStatus);
        if (status.appointmentStatus !== 'CONFIRMED' || !status.appointmentId) throw new Error(status.reviewReason || 'Wallet payment could not confirm this appointment. Check My Appointments before retrying.');
      } else if ('mode' in order && order.mode === 'MOCK') {
        const status = await appointmentService.confirmTestBookingPayment(order.bookingIntentId);
        if (status.appointmentStatus !== 'CONFIRMED' || !status.appointmentId) throw new Error(status.reviewReason || 'Payment has not been confirmed.');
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
      }
      setSuccess(true);
    } catch (reason) { setError(getErrorMessage(reason, 'Payment could not be completed. No appointment is confirmed.')); }
    finally { setBusy(false); }
  };

  if (!selection) return <Card><Notice tone="warning">Choose an available time from Find Care to review your appointment.</Notice><Link to="/patient/clinics"><Button>Find care</Button></Link></Card>;
  return <>
    <PageHeading eyebrow="APPOINTMENT REVIEW" title="Review and pay" />
    <Card className="overflow-hidden"><SectionHeading title="Booking details" description="Confirm the clinic, doctor, schedule, payment and patient details." />
      <dl className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
        <div><dt className="text-xs font-semibold uppercase text-text-muted">Clinic</dt><dd className="m-0 mt-1 font-medium">{profile?.clinic.name ?? 'Loading clinic…'}</dd></div>
        <div><dt className="text-xs font-semibold uppercase text-text-muted">Doctor</dt><dd className="m-0 mt-1 font-medium">{profile?.name ?? 'Loading doctor…'}</dd></div>
        <div><dt className="text-xs font-semibold uppercase text-text-muted">Appointment date</dt><dd className="m-0 mt-1 font-medium">{selection.date}</dd></div>
        <div><dt className="text-xs font-semibold uppercase text-text-muted">Selected time</dt><dd className="m-0 mt-1 font-medium">{slot ? `${slot.localStartTime}–${slot.localEndTime}` : 'Checking availability…'}</dd></div>
        <div><dt className="text-xs font-semibold uppercase text-text-muted">Payment</dt><dd className="m-0 mt-1 font-medium">{profile ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: profile.currency }).format(profile.consultationFee) : 'Loading fee…'}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase text-text-muted">Pay with</dt><dd className="m-0 mt-2 flex flex-wrap gap-4 text-sm"><label className="flex items-center gap-2"><input type="radio" name="paymentMethod" value="RAZORPAY" checked={paymentMethod === 'RAZORPAY'} onChange={() => setPaymentMethod('RAZORPAY')} /> Razorpay</label><label className="flex items-center gap-2"><input type="radio" name="paymentMethod" value="WALLET" checked={paymentMethod === 'WALLET'} onChange={() => setPaymentMethod('WALLET')} /> Wallet · {walletBalance === null ? 'balance unavailable' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(walletBalance / 100)}</label></dd>{paymentMethod === 'WALLET' && profile && walletBalance !== null && walletBalance < Math.round(profile.consultationFee * 100) ? <p className="mt-1 text-xs text-danger">Your wallet balance is lower than the appointment fee. Add money in My Wallet or choose Razorpay.</p> : null}</div>
        <div><dt className="text-xs font-semibold uppercase text-text-muted">Patient details</dt><dd className="m-0 mt-1 font-medium">{patient?.name} · {patient?.email}</dd></div>
      </dl>
      {error ? <Notice tone="error" className="mx-4">{error}</Notice> : null}
      {success ? <Notice tone="success" className="mx-4">Payment verified and appointment confirmed.</Notice> : null}
      {slot === null && profile ? <Notice tone="warning" className="mx-4">This time is no longer available. Return to Find Care and choose another slot.</Notice> : null}
      <div className="flex flex-wrap gap-2 p-4 pt-0"><Link to="/patient/clinics"><Button variant="secondary" disabled={busy}>Back to Find Care</Button></Link>{success ? <Link to="/patient/appointments"><Button>View appointment</Button></Link> : <Button disabled={busy || !profile || !slot || (paymentMethod === 'WALLET' && walletBalance !== null && walletBalance < Math.round((profile?.consultationFee ?? 0) * 100))} onClick={() => void confirm()}>{busy ? 'Processing payment…' : paymentMethod === 'WALLET' ? 'Confirm with wallet' : 'Confirm and pay'}</Button>}</div>
    </Card>
  </>;
}
