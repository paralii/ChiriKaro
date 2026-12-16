import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Dialog, DialogAction } from '@/components/atoms/Dialog';
import { Notice } from '@/components/atoms/Notice';
import { DetailList } from '@/components/molecules/DetailList';
// import { PageHeading } from '@/components/molecules/PageHeading';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { PatientAppointmentStatusBadge } from '@/features/patient/components/PatientAppointmentStatusBadge';
import { PatientPaymentSummary } from '@/features/patient/components/PatientPaymentSummary';
import { PatientAppointmentOutcomeCard } from '@/features/patient/components/PatientAppointmentOutcome';
import { getPaymentPresentation } from '@/features/patient/components/paymentPresentation';
import { appointmentService, type AppointmentPaymentStatus, type PatientAppointmentOutcome } from '@/features/patient/services/appointmentService';
import { patientQueueService, type PatientQueueEntry } from '@/features/patient/services/patientQueueService';
import { publicDirectoryService } from '@/features/patient/services/publicDirectoryService';
import { getErrorMessage } from '@/shared/lib/http';
import type { DatedAvailability, PatientAppointment } from '@/shared/types';
import { isRealDate } from '@/shared/utils/validators';

export type RazorpayCheckoutOptions = {
  key: string; amount: number; currency: string; name: string; description: string; order_id: string;
  prefill?: { name?: string; email?: string; contact?: string };
  handler: (result: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => void;
  modal: { ondismiss: () => void };
};
type PaymentStage = 'summary' | 'processing' | 'pending' | 'success' | 'failure' | 'dismissed' | 'initialization-error';
declare global { interface Window { Razorpay?: new (options: RazorpayCheckoutOptions) => { open: () => void }; } }

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpayCheckout = 'true';
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatLocalDate(date: string) {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
}

function localDateInZone(timeZone: string, date: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function calendarTimestamp(value: string) {
  return new Date(value).toISOString().replaceAll('-', '').replaceAll(':', '').replace(/\.\d{3}Z$/, 'Z');
}

export default function PatientAppointmentDetailsPage() {
  const { appointmentId = '' } = useParams();
  const [appointment, setAppointment] = useState<PatientAppointment | null>(null);
  const [currentTime] = useState(() => Date.now());
  const [loadedId, setLoadedId] = useState('');
  const [error, setError] = useState<{ id: string; message: string; missing: boolean } | null>(null);
  const [payment, setPayment] = useState<AppointmentPaymentStatus | null>(null);
  const [outcomeResult, setOutcomeResult] = useState<{ appointmentId: string; outcome: PatientAppointmentOutcome | null; loading: boolean; error: string } | null>(null);
  const [paymentError, setPaymentError] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [queueResult, setQueueResult] = useState<{ appointmentId: string; entry: PatientQueueEntry | null; error: boolean } | null>(null);
  const [clinicContact, setClinicContact] = useState<{ address: string | null; city: string | null; state: string | null; pincode: string | null; phone: string | null } | null>(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [paymentStage, setPaymentStage] = useState<PaymentStage>('summary');
  const [paymentDialogError, setPaymentDialogError] = useState('');
  const [paymentOrderAmount, setPaymentOrderAmount] = useState<number | undefined>();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [availability, setAvailability] = useState<DatedAvailability | null>(null);
  const [availabilityBusy, setAvailabilityBusy] = useState(false);
  const [selectedTime, setSelectedTime] = useState('');
  const [rescheduleConfirmOpen, setRescheduleConfirmOpen] = useState(false);
  const [rescheduleBusy, setRescheduleBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const queueStatusRelevant = Boolean(appointment && appointment.localDate === localDateInZone(appointment.timeZone, new Date()) && ['CONFIRMED', 'COMPLETED'].includes(appointment.status));
  const loading = loadedId !== appointmentId;
  const currentError = error?.id === appointmentId ? error : null;
  const currentQueueResult = queueResult?.appointmentId === appointmentId ? queueResult : null;
  const currentOutcomeResult = outcomeResult?.appointmentId === appointmentId ? outcomeResult : null;
  const outcome = currentOutcomeResult?.outcome ?? null;
  const outcomeLoading = appointment?.status === 'COMPLETED' && (!currentOutcomeResult || currentOutcomeResult.loading);
  const outcomeError = currentOutcomeResult?.error ?? '';
  const appointmentQueue = currentQueueResult?.entry ?? null;
  const queueStatusLoaded = currentQueueResult !== null;
  const queueStatusError = currentQueueResult?.error ?? false;

  const refreshPayment = useCallback(async (id: string, showError = true) => {
    setPaymentLoading(true);
    setPaymentError('');
    try { const current = await appointmentService.getPaymentStatus(id); setPayment(current); return current; }
    catch (reason) { if (showError) setPaymentError(getErrorMessage(reason, 'Could not load payment status.')); return null; }
    finally { setPaymentLoading(false); }
  }, []);

  useEffect(() => {
    let active = true;
    void appointmentService.get(appointmentId).then((result) => {
      if (active) {
        setAppointment(result);
        if (result.status === 'COMPLETED') {
          setOutcomeResult({ appointmentId, outcome: null, loading: true, error: '' });
          void appointmentService.getOutcome(appointmentId).then((visitOutcome) => {
            if (active) setOutcomeResult({ appointmentId, outcome: visitOutcome, loading: false, error: '' });
          }).catch((reason: unknown) => {
            if (active) setOutcomeResult({ appointmentId, outcome: null, loading: false, error: getErrorMessage(reason, 'Could not load the visit outcome.') });
          });
        }
        setClinicContact(null);
        void publicDirectoryService.clinicProfile(result.listingId).then((profile) => {
          if (active) setClinicContact(profile);
        }).catch(() => { if (active) setClinicContact(null); });
        setError(null);
        void refreshPayment(appointmentId);
      }
    }).catch((reason: unknown) => {
      if (!active) return;
      setError({ id: appointmentId, missing: axios.isAxiosError(reason) && reason.response?.status === 404, message: getErrorMessage(reason, 'Could not load appointment details.') });
    }).finally(() => { if (active) setLoadedId(appointmentId); });
    return () => { active = false; };
  }, [appointmentId, refreshPayment]);

  useEffect(() => {
    let active = true;
    if (!queueStatusRelevant) {
      return () => { active = false; };
    }
    const refreshQueue = () => {
      void patientQueueService.list().then((entries) => {
        if (active) {
          setQueueResult({ appointmentId, entry: entries.find((entry) => entry.appointmentId === appointmentId) ?? null, error: false });
        }
      }).catch(() => { if (active) setQueueResult({ appointmentId, entry: null, error: true }); });
    };
    refreshQueue();
    const timer = window.setInterval(refreshQueue, 15_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [appointmentId, queueStatusRelevant]);

  const changeAppointment = async () => {
    if (!appointment || cancelBusy) return;
    setCancelBusy(true); setActionError('');
    try {
      const updated = await appointmentService.cancel(appointment.appointmentId, cancelReason.trim());
      setAppointment(updated); setCancelOpen(false); setRescheduleOpen(false);
      setCancelReason('');
      const cancellationStatus = updated.cancellationRequest?.status;
      setActionError(cancellationStatus === 'PENDING_REVIEW'
        ? 'Cancellation sent to your clinic for review. The appointment remains booked until the clinic decides.'
        : cancellationStatus === 'REJECTED'
          ? `The clinic declined this cancellation. ${updated.cancellationRequest?.reviewReason || 'Your appointment remains confirmed.'}`
          : cancellationStatus === 'APPROVED'
            ? updated.cancellationRequest?.refundAmountMinor
              ? 'Cancellation approved. The eligible amount was credited to your wallet.'
              : 'Cancellation approved.'
            : updated.cancellationRequest?.refundAmountMinor
              ? 'Appointment cancelled. The eligible amount was credited to your wallet.'
              : 'Appointment cancelled.');
      void refreshPayment(updated.appointmentId, false);
    } catch (reason) { setActionError(getErrorMessage(reason, 'Could not cancel this appointment.')); }
    finally { setCancelBusy(false); }
  };


  const loadAvailability = async (date: string) => {
    if (!appointment) return;
    setRescheduleDate(date); setAvailability(null); setSelectedTime(''); setActionError('');
    if (!isRealDate(date)) { setActionError('Choose a valid appointment date.'); return; }
    setAvailabilityBusy(true);
    try { setAvailability(await publicDirectoryService.availability(appointment.listingId, date)); }
    catch (reason) { setActionError(getErrorMessage(reason, 'Could not load appointment times.')); }
    finally { setAvailabilityBusy(false); }
  };

  const confirmReschedule = async () => {
    if (!appointment || !selectedTime || rescheduleBusy) return;
    setRescheduleBusy(true); setActionError('');
    try {
      const updated = await appointmentService.reschedule(appointment.appointmentId, { listingId: appointment.listingId, date: rescheduleDate, startsAt: selectedTime });
      setAppointment(updated); setRescheduleOpen(false); setRescheduleConfirmOpen(false); setAvailability(null); setSelectedTime('');
      setActionError('Appointment rescheduled. Its fee and payment status were preserved.');
      void refreshPayment(updated.appointmentId, false);
    } catch (reason) { setActionError(getErrorMessage(reason, 'Could not reschedule this appointment.')); }
    finally { setRescheduleBusy(false); }
  };

  const applyPayment = (updated: PatientAppointment, currentPayment: AppointmentPaymentStatus, stage: 'pending' | 'success' | 'failure' | 'dismissed') => {
    setAppointment(updated); setPayment(currentPayment); setPaymentDialogError('');
    const presentation = getPaymentPresentation(updated, currentPayment);
    setPaymentStage(presentation.confirmed ? 'success' : currentPayment.paymentStatus === 'FAILED' ? 'failure' : stage);
    setPaymentDialogOpen(true);
  };

  const pay = async () => {
    if (!appointment || paymentBusy) return;
    const currentAppointment = appointment;
    setPaymentBusy(true); setPaymentDialogError(''); setPaymentStage('processing');
    try {
      const order = await appointmentService.createPaymentOrder(currentAppointment.appointmentId);
      setPaymentOrderAmount(order.amountMinor);
      if (order.mode === 'MOCK') {
        const testPayment = await appointmentService.confirmTestPayment(currentAppointment.appointmentId);
        const [updated, latestPayment] = await Promise.all([appointmentService.get(currentAppointment.appointmentId), appointmentService.getPaymentStatus(currentAppointment.appointmentId)]);
        applyPayment(updated, latestPayment ?? testPayment, 'pending');
        return;
      }
      if (!await loadRazorpay() || !window.Razorpay) throw new Error('Secure checkout could not be loaded. Please try again.');
      const checkout = new window.Razorpay({
        key: order.keyId, amount: order.amountMinor, currency: order.currency, name: 'ChiriKaro',
        description: `Appointment with ${currentAppointment.doctorName}`, order_id: order.orderId,
        handler: (result) => {
          void (async () => {
            try {
              await appointmentService.verifyPayment(currentAppointment.appointmentId, result);
              const [updated, latestPayment] = await Promise.all([appointmentService.get(currentAppointment.appointmentId), appointmentService.getPaymentStatus(currentAppointment.appointmentId)]);
              applyPayment(updated, latestPayment, 'pending');
            } catch (reason) {
              setPaymentDialogError(getErrorMessage(reason, 'Payment verification is not complete.'));
              try { const [updated, latestPayment] = await Promise.all([appointmentService.get(currentAppointment.appointmentId), appointmentService.getPaymentStatus(currentAppointment.appointmentId)]); applyPayment(updated, latestPayment, 'pending'); }
              catch { setPaymentStage('pending'); setPaymentDialogOpen(true); }
            } finally { setPaymentBusy(false); }
          })();
        },
        modal: { ondismiss: () => {
          void Promise.all([appointmentService.get(currentAppointment.appointmentId), appointmentService.getPaymentStatus(currentAppointment.appointmentId)])
            .then(([updated, latestPayment]) => applyPayment(updated, latestPayment, 'dismissed'))
            .catch(() => { setPaymentDialogError('Checkout was closed. Payment status could not be confirmed.'); setPaymentStage('dismissed'); setPaymentDialogOpen(true); })
            .finally(() => setPaymentBusy(false));
        } },
      });
      setPaymentDialogOpen(false);
      window.setTimeout(() => checkout.open(), 0);
    } catch (reason) {
      setPaymentDialogError(getErrorMessage(reason, 'Could not start secure payment.'));
      setPaymentStage('initialization-error'); setPaymentDialogOpen(true); setPaymentBusy(false);
    }
  };

  const paymentPresentation = appointment ? getPaymentPresentation(appointment, payment) : null;
  const formatMoney = (amountMinor: number) => appointment
    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: appointment.feeCurrency }).format(amountMinor / 100)
    : '';
  const latestQueueTransition = appointmentQueue?.statusHistory[appointmentQueue.statusHistory.length - 1];
  const queueWasRecalled = appointmentQueue?.status === 'WAITING' && latestQueueTransition?.fromStatus === 'SKIPPED' && latestQueueTransition.toStatus === 'WAITING';
  const queueStatusLabel = !appointmentQueue ? 'Not checked in yet' : queueWasRecalled ? 'Recalled · waiting' : ({ WAITING: 'Checked in · waiting', SKIPPED: 'Skipped', IN_CONSULTATION: 'Consultation in progress', COMPLETED: 'Consultation completed', CANCELLED: 'Queue entry cancelled', NO_SHOW: 'Marked as no-show' } as const)[appointmentQueue.status];
  const paymentNextStep = !appointment ? '' : appointment.cancellationRequest?.status === 'PENDING_REVIEW'
    ? 'Wait for the clinic to review your cancellation request.'
    : appointment.cancellationRequest && ['APPROVED', 'AUTO_APPROVED'].includes(appointment.cancellationRequest.status)
      ? appointment.cancellationRequest.refundAmountMinor > 0 ? 'No action needed. Your eligible refund was credited to your wallet.' : 'No payment action is needed for this cancelled appointment.'
      : paymentPresentation?.retryAvailable
        ? 'Complete secure checkout before the payment hold expires.'
        : appointment.status === 'PENDING_PAYMENT' && appointment.holdExpired
          ? 'This payment hold has expired. Start a new booking to request another time.'
          : payment?.paymentStatus === 'SUCCEEDED' && appointment.status !== 'CONFIRMED' && appointment.status !== 'COMPLETED'
            ? 'Payment was received, but the appointment is not confirmed. Contact the clinic before taking further payment action.'
            : paymentPresentation?.confirmed
              ? 'No action needed. Payment is verified and the appointment is confirmed.'
              : appointment.status === 'COMPLETED'
                ? 'No payment action is needed for this completed appointment.'
                : appointment.status === 'CANCELLED'
                  ? 'This appointment is cancelled. Check the refund status above if a refund applies.'
                  : paymentLoading ? 'Checking the latest payment details.' : 'Payment status could not be confirmed. Reload this page to check again.';
  const clinicAddress = clinicContact ? [clinicContact.address, clinicContact.city, clinicContact.state, clinicContact.pincode].filter(Boolean).join(', ') : '';
  const googleCalendarUrl = appointment ? `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: `Dental appointment · ${appointment.doctorName}`, dates: `${calendarTimestamp(appointment.startsAt)}/${calendarTimestamp(appointment.endsAt)}`, details: `Appointment ${appointment.reference} at ${appointment.clinicName}${clinicContact?.phone ? ` · Phone: ${clinicContact.phone}` : ''}`, location: clinicAddress, ctz: appointment.timeZone }).toString()}` : '';
  const timeline = appointment ? [
    { at: appointment.createdAt, title: 'Appointment booked', detail: `Reference ${appointment.reference}` },
    ...appointment.changeHistory.map((change) => ({ at: change.changedAt, title: change.type === 'CANCELLED' ? 'Cancellation recorded' : 'Appointment rescheduled', detail: `Previous time: ${change.previousLocalDate}, ${change.previousLocalStartTime}–${change.previousLocalEndTime}` })),
    ...(appointment.cancellationRequest ? [
      { at: appointment.cancellationRequest.requestedAt, title: 'Cancellation requested', detail: appointment.cancellationRequest.reason },
      ...(appointment.cancellationRequest.reviewedAt ? [{ at: appointment.cancellationRequest.reviewedAt, title: appointment.cancellationRequest.status === 'REJECTED' ? 'Cancellation declined' : 'Cancellation reviewed', detail: appointment.cancellationRequest.reviewReason || appointment.cancellationRequest.status.replaceAll('_', ' ').toLowerCase() }] : []),
    ] : []),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()) : [];

  return <>
    <div className="mb-5"><Link to="/patient/appointments" className="text-sm font-semibold text-primary-hover underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">← Back to appointments</Link></div>
    {/* <PageHeading eyebrow="APPOINTMENT DETAILS" title={loading ? 'Loading appointment…' : appointment ? `Appointment ${appointment.reference}` : 'Appointment details'} /> */}
    {loading ? <Card className="p-5"><div aria-busy="true" className="grid gap-3"><div className="h-5 w-1/2 animate-pulse rounded bg-page" /><div className="h-24 animate-pulse rounded bg-page" /><span className="sr-only">Loading appointment details</span></div></Card> : null}
    {!loading && currentError ? <Card className="p-4 sm:p-5"><Notice tone={currentError.missing ? 'warning' : 'error'}>{currentError.missing ? 'This appointment could not be found.' : currentError.message}</Notice><Link to="/patient/appointments"><Button variant="secondary">Return to appointments</Button></Link></Card> : null}
    {!loading && !currentError && appointment ? <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.75fr)]">
      <Card className="mt-0 overflow-hidden">
        <SectionHeading title={loading ? 'Loading appointment…' : appointment ? `Appointment ${appointment.reference}` : 'Appointment details'} description="Your booking details at a glance." action={appointment.status === 'CONFIRMED' && new Date(appointment.startsAt).getTime() > currentTime ? <a href={googleCalendarUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center justify-center rounded-ui bg-primary px-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Add to Google Calendar</a> : null} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5"><span className="text-xs text-text-muted">Reference · {appointment.reference}</span><PatientAppointmentStatusBadge appointment={appointment} /></div>
        <DetailList items={[
          ['Clinic', appointment.clinicName], ['Doctor', appointment.doctorName], ['Date', formatLocalDate(appointment.localDate)],
          ['Time', `${appointment.localStartTime}–${appointment.localEndTime} (${appointment.timeZone})`],
          ['Booking created', new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(appointment.createdAt))],
          ...(appointment.status === 'PENDING_PAYMENT' ? [['Payment hold expires', new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(appointment.holdExpiresAt))] as [string, string]] : []),
        ]} />
        <div className="border-t border-border px-4 py-4 sm:px-5"><h2 className="m-0 text-sm font-semibold text-text-primary">Manage appointment</h2><p className="mb-0 mt-1 text-xs text-text-muted">Available actions depend on appointment status and clinic schedule.</p>
          <div className="mt-3 grid gap-3">
            {['CONFIRMED', 'PENDING_PAYMENT'].includes(appointment.status) ? <details className="rounded-lg border border-border bg-page/50 px-3 py-2.5"><summary className="cursor-pointer text-sm font-semibold text-text-primary">Cancellation & reschedule policy</summary><div className="mt-3 grid gap-3 border-t border-border pt-3 text-sm text-text-secondary"><p className="m-0"><strong className="text-text-primary">Cancellation:</strong> More than 24 hours before the appointment, eligible cancellations may be approved automatically and refunds credited to your wallet. Within 24 hours, the clinic reviews the request; the appointment stays confirmed until a decision is made.</p><p className="m-0"><strong className="text-text-primary">Rescheduling:</strong> Paid, confirmed appointments may be rescheduled once, at least 24 hours before the start time, with the same clinic and doctor. The appointment fee and payment status are preserved.</p></div></details> : null}
            {actionError && !appointment.cancellationRequest ? <Notice tone={actionError.startsWith('The clinic declined') ? 'warning' : actionError.startsWith('Appointment cancelled') || actionError.startsWith('Cancellation approved') || actionError.startsWith('Cancellation sent') || actionError.startsWith('Appointment rescheduled') ? 'success' : 'error'}>{actionError}</Notice> : null}
            {appointment.status === 'CONFIRMED' && (new Date(appointment.startsAt).getTime() > currentTime || ['WAITING', 'SKIPPED'].includes(appointmentQueue?.status ?? '')) ? <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="secondary" disabled={appointment.cancellationRequest?.status === 'PENDING_REVIEW'} onClick={() => { setActionError(''); setCancelReason(''); setCancelOpen(true); }}>{appointmentQueue && ['WAITING', 'SKIPPED'].includes(appointmentQueue.status) ? 'Leave queue and cancel' : appointment.cancellationRequest?.status === 'PENDING_REVIEW' ? 'Cancellation under review' : 'Cancel appointment'}</Button>{appointment.changeWindowOpen ? appointment.rescheduleCount < 1 ? <Button type="button" size="sm" variant="secondary" onClick={() => { setActionError(''); setRescheduleOpen((open) => !open); if (!rescheduleOpen) void loadAvailability(appointment.localDate); }}>{rescheduleOpen ? 'Close rescheduling' : 'Reschedule appointment'}</Button> : <span className="self-center text-xs text-text-muted">Reschedule limit used</span> : null}</div> : null}
            {appointment.status === 'PENDING_PAYMENT' && !appointment.holdExpired && appointment.changeWindowOpen ? <Button type="button" size="sm" variant="secondary" className="justify-self-start" onClick={() => { setActionError(''); setCancelOpen(true); }}>Cancel appointment</Button> : null}
            {appointment.status === 'CONFIRMED' && !appointment.changeWindowOpen && new Date(appointment.startsAt).getTime() > currentTime ? <p className="m-0 text-sm text-text-muted">Rescheduling is closed within 24 hours. Cancellation requests still go to clinic review.</p> : null}
            {!['CONFIRMED', 'PENDING_PAYMENT'].includes(appointment.status) ? <p className="m-0 text-sm text-text-muted">No changes are available for this appointment.</p> : null}
            {rescheduleOpen ? <div className="grid gap-4 rounded-xl border border-border bg-page/60 p-4 sm:grid-cols-[minmax(12rem,18rem)_1fr] sm:p-5" aria-label="Choose a new appointment time">
              <div><label className="grid gap-1.5 text-sm font-semibold text-text-secondary">New appointment date<input type="date" required value={rescheduleDate} onChange={(event) => void loadAvailability(event.target.value)} className="min-h-11 rounded-md border border-border-strong bg-surface-elevated px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" /></label><p className="mb-0 mt-2 text-xs leading-relaxed text-text-muted">One reschedule is allowed, at least 24 hours before the appointment. The fee and payment status stay unchanged.</p></div>
              <div><p className="m-0 text-sm font-semibold text-text-secondary">Available appointment times</p>{availabilityBusy ? <p role="status" className="mb-0 mt-2 text-sm text-text-muted">Loading available times…</p> : null}{availability && !availability.slots.length ? <p className="mb-0 mt-2 text-sm text-text-muted">No available times on this date.</p> : null}{availability?.slots.length ? <div className="mt-2 flex flex-wrap gap-2">{availability.slots.map((slot) => <Button key={slot.startAt} type="button" size="sm" variant={selectedTime === slot.startAt ? 'primary' : 'secondary'} onClick={() => setSelectedTime(slot.startAt)}>{slot.localStartTime}–{slot.localEndTime}</Button>)}</div> : null}<Button type="button" size="sm" className="mt-4" disabled={!selectedTime || availabilityBusy} onClick={() => setRescheduleConfirmOpen(true)}>Review new time</Button></div>
            </div> : null}
          </div>
        </div>
      </Card>

      {queueStatusRelevant ? <Card className="mt-0 overflow-hidden"><SectionHeading title="Clinic visit status" description="Queue status refreshes automatically every 15 seconds." />
        <div className="grid gap-3 p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><p className="m-0 text-sm font-semibold text-text-primary">{queueStatusError ? 'Queue status unavailable' : !queueStatusLoaded ? 'Checking queue status…' : queueStatusLabel}</p>{appointmentQueue ? <span className="rounded-full bg-info-soft px-3 py-1.5 text-xs font-semibold text-info">Token {appointmentQueue.tokenNumber}</span> : null}</div>
          {appointmentQueue ? <><p className="m-0 text-xs text-text-secondary">{appointmentQueue.clinicName} · {appointmentQueue.doctorName}</p>{appointmentQueue.queuePosition !== null ? <div className="grid gap-1 rounded-lg bg-page/60 p-3 text-sm sm:grid-cols-2"><p className="m-0 text-text-secondary"><span className="font-medium text-text-primary">Queue position:</span> {appointmentQueue.status === 'IN_CONSULTATION' ? 'Now being seen' : `#${appointmentQueue.queuePosition}`}</p><p className="m-0 text-text-secondary"><span className="font-medium text-text-primary">Estimated wait:</span> {appointmentQueue.status === 'IN_CONSULTATION' ? 'You are being seen' : appointmentQueue.estimatedWaitMinutes === null ? 'Not available yet' : appointmentQueue.estimatedWaitMinutes === 0 ? 'You are next' : `About ${appointmentQueue.estimatedWaitMinutes} min`}</p></div> : null}{appointmentQueue.estimatedWaitMinutes !== null && appointmentQueue.status !== 'IN_CONSULTATION' ? <p className="m-0 text-[11px] text-text-muted">Estimate based on completed consultations today; actual wait can vary.</p> : null}{appointmentQueue.statusHistory.length ? <ol className="mb-0 mt-1 grid gap-2 border-l border-border pl-4 text-xs text-text-muted">{appointmentQueue.statusHistory.map((event, index) => <li key={`${event.changedAt}-${index}`}><span className="font-medium text-text-secondary">{event.toStatus === 'WAITING' && event.fromStatus === 'SKIPPED' ? 'Recalled to queue' : event.toStatus.replaceAll('_', ' ')}</span> · {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointmentQueue.timeZone }).format(new Date(event.changedAt))}</li>)}</ol> : null}</> : queueStatusLoaded && !queueStatusError ? <p className="m-0 text-sm text-text-secondary">The clinic has not checked you into today’s queue yet.</p> : null}
        </div>
      </Card> : null}

      {appointment.status === 'COMPLETED' ? <PatientAppointmentOutcomeCard outcome={outcome} loading={outcomeLoading} error={outcomeError} timeZone={appointment.timeZone} /> : null}

      <Card className="mt-0 overflow-hidden"><SectionHeading title="Payment" description="Payment status, amount, and next step." />
        <div className="grid gap-4 p-4 sm:p-5">
          {paymentLoading && !payment ? <p role="status" className="m-0 text-sm text-text-muted">Checking payment status…</p> : null}
          {paymentError ? <Notice tone="error">{paymentError}</Notice> : null}
          {payment || !paymentLoading ? <Notice tone={paymentPresentation?.tone ?? 'warning'}><strong>{paymentPresentation?.title ?? 'Payment status unavailable'}</strong><span className="mt-1 block">{paymentPresentation?.message ?? 'Reload this page to check the latest payment status.'}</span></Notice> : null}
          <dl className="grid gap-2 border-t border-border pt-3 text-sm"><div className="flex justify-between gap-4 font-semibold text-text-primary"><dt>{payment?.paymentStatus === 'SUCCEEDED' ? 'Amount paid' : appointment.status === 'PENDING_PAYMENT' && !appointment.holdExpired ? 'Amount due' : 'Appointment amount'}</dt><dd className="m-0">{formatMoney(paymentOrderAmount ?? appointment.feeAmountMinor)}</dd></div>{appointment.cancellationRequest && appointment.cancellationRequest.refundAmountMinor > 0 ? <div className="flex justify-between gap-4 border-t border-border pt-2 text-text-secondary"><dt>Refund {['APPROVED', 'AUTO_APPROVED'].includes(appointment.cancellationRequest.status) ? 'credited' : 'if approved'}</dt><dd className="m-0 font-medium text-text-primary">{formatMoney(appointment.cancellationRequest.refundAmountMinor)}</dd></div> : null}</dl>
          <div className="grid gap-1 border-t border-border pt-3"><h3 className="m-0 text-sm font-semibold text-text-primary">Next step</h3><p className="m-0 text-sm text-text-secondary">{paymentNextStep}</p></div>
          {appointment.status === 'PENDING_PAYMENT' && !appointment.holdExpired ? <Button type="button" disabled={paymentBusy} onClick={() => { setPaymentStage('summary'); setPaymentOrderAmount(undefined); setPaymentDialogError(''); setPaymentDialogOpen(true); }}>{paymentPresentation?.retryAvailable ? 'Retry secure payment' : 'Continue to secure payment'}</Button> : null}
          {appointment.status === 'PENDING_PAYMENT' && appointment.holdExpired ? <p className="m-0 text-sm text-text-secondary">This payment hold expired. Start a new booking to request another time.</p> : null}
        </div>
      </Card>

      <Card className="mt-0 overflow-hidden lg:col-span-2"><SectionHeading title="Clinic & preparation" description="Clinic contact details and reminders for your visit." />
        <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-2"><section><h3 className="m-0 text-sm font-semibold text-text-primary">Clinic details</h3>{clinicContact ? <div className="mt-2 grid gap-1 text-sm text-text-secondary">{[clinicContact.address, [clinicContact.city, clinicContact.state, clinicContact.pincode].filter(Boolean).join(', ')].filter(Boolean).map((line, index) => <p key={index} className="m-0">{line}</p>)}{clinicContact.phone ? <a className="font-semibold text-primary-hover underline-offset-4 hover:underline" href={`tel:${clinicContact.phone}`}>{clinicContact.phone}</a> : null}{!clinicContact.address && !clinicContact.city && !clinicContact.state && !clinicContact.pincode && !clinicContact.phone ? <p className="m-0">Contact details are not available.</p> : null}</div> : <p className="mb-0 mt-2 text-sm text-text-muted">Clinic contact details are unavailable right now.</p>}{clinicAddress ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clinicAddress)}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-primary-hover underline-offset-4 hover:underline">Get directions</a> : null}</section>
          <section><h3 className="m-0 text-sm font-semibold text-text-primary">Before you visit</h3><ul className="mb-0 mt-2 grid list-disc gap-2 pl-5 text-sm text-text-secondary"><li>Plan to arrive 10–15 minutes early for check-in.</li><li>Bring a photo ID and any relevant dental or medical records, X-rays, or referral documents.</li><li>Keep your appointment reference handy: <span className="font-medium text-text-primary">{appointment.reference}</span>.</li><li>If you need to change your plans, use the appointment actions or contact the clinic.</li></ul></section>
        </div>
      </Card>

      <Card className="mt-0 overflow-hidden lg:col-span-2"><SectionHeading title="Appointment history" description="Review status changes and earlier scheduled times." />
        <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-2"><section><h3 className="m-0 text-sm font-semibold text-text-primary">Status timeline</h3><p className="mb-0 mt-1 text-xs text-text-muted">Appointment and cancellation events recorded so far.</p><ol className="mb-0 mt-4 grid gap-0">{timeline.map((event, index) => <li key={`${event.title}-${event.at}-${index}`} className="relative grid grid-cols-[1rem_minmax(0,1fr)] gap-3 pb-4 last:pb-0"><span aria-hidden="true" className={`relative mt-1 h-3 w-3 rounded-full ${index === timeline.length - 1 ? 'bg-primary' : 'bg-border-strong'} after:absolute after:left-1/2 after:top-3 after:h-full after:w-px after:-translate-x-1/2 after:bg-border last:after:hidden`} /><div><p className="m-0 text-sm font-semibold text-text-primary">{event.title}</p><p className="mb-0 mt-0.5 text-xs text-text-muted">{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(event.at))}</p>{event.detail ? <p className="mb-0 mt-1 text-sm text-text-secondary">{event.detail}</p> : null}</div></li>)}</ol><p className="mb-0 mt-4 text-xs text-text-muted">Current appointment status: {appointment.status.replaceAll('_', ' ')}{payment?.paymentStatus ? ` · Payment: ${payment.paymentStatus.replaceAll('_', ' ')}` : ''}</p></section>
          {appointment.changeHistory.length ? <section><h3 className="m-0 text-sm font-semibold text-text-primary">Previous appointment times</h3><p className="mb-0 mt-1 text-xs text-text-muted">Earlier scheduled times for this appointment.</p><ol className="mb-0 mt-3 grid gap-2">{[...appointment.changeHistory].reverse().map((change, index) => <li key={`${change.type}-${change.changedAt}-${index}`} className="rounded-lg border border-border bg-page/50 p-3"><p className="m-0 text-sm font-semibold text-text-primary">{formatLocalDate(change.previousLocalDate)}</p><p className="mb-0 mt-1 text-sm text-text-secondary">{change.previousLocalStartTime}–{change.previousLocalEndTime} · {change.type === 'CANCELLED' ? 'Cancelled' : 'Rescheduled'}</p><p className="mb-0 mt-1 text-xs text-text-muted">Changed {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(change.changedAt))}</p></li>)}</ol></section> : null}
        </div>
      </Card>
    </div> : null}
    <Dialog open={cancelOpen} onClose={() => { if (!cancelBusy) setCancelOpen(false); }} title="Request appointment cancellation" description="Give the clinic a reason. Cancellations more than 24 hours ahead are automatic; later cancellations need clinic review." variant="warning" closeOnBackdrop={!cancelBusy} closeOnEscape={!cancelBusy} footer={<><DialogAction variant="secondary" disabled={cancelBusy} onClick={() => setCancelOpen(false)}>Keep appointment</DialogAction><DialogAction disabled={cancelBusy || cancelReason.trim().length < 3} onClick={() => void changeAppointment()}>{cancelBusy ? 'Submitting…' : 'Submit cancellation'}</DialogAction></>}>
      {appointment ? <div className="space-y-3 text-sm leading-relaxed text-text-secondary"><p className="m-0 font-semibold text-text-primary">{appointment.clinicName} · {appointment.doctorName}</p><p className="m-0">{formatLocalDate(appointment.localDate)} · {appointment.localStartTime}–{appointment.localEndTime}</p><label className="grid gap-2 font-medium">Cancellation reason<textarea required minLength={3} maxLength={1000} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} rows={4} className="rounded-md border border-border-strong bg-surface-elevated px-3 py-2 text-sm text-text-primary" /></label></div> : null}
    </Dialog>
    <Dialog open={rescheduleConfirmOpen} onClose={() => { if (!rescheduleBusy) setRescheduleConfirmOpen(false); }} title="Confirm new appointment time?" description="The server will check eligibility and availability before changing this appointment." variant="warning" closeOnBackdrop={!rescheduleBusy} closeOnEscape={!rescheduleBusy} footer={<><DialogAction variant="secondary" disabled={rescheduleBusy} onClick={() => setRescheduleConfirmOpen(false)}>Go back</DialogAction><DialogAction disabled={rescheduleBusy} onClick={() => void confirmReschedule()}>{rescheduleBusy ? 'Updating…' : 'Confirm new time'}</DialogAction></>}>
      {appointment && availability ? <p className="m-0 text-sm text-text-secondary">{appointment.clinicName} · {appointment.doctorName}<br />{formatLocalDate(rescheduleDate)} · {availability.slots.find((slot) => slot.startAt === selectedTime)?.localStartTime ?? 'Selected time'}</p> : null}
    </Dialog>
    <Dialog open={paymentDialogOpen} onClose={() => { if (!paymentBusy) setPaymentDialogOpen(false); }} title={paymentStage === 'summary' ? 'Review appointment payment' : paymentStage === 'processing' ? 'Processing payment…' : paymentStage === 'success' ? 'Payment confirmed' : paymentStage === 'failure' ? 'Payment failed' : paymentStage === 'initialization-error' ? 'Could not start payment' : paymentStage === 'dismissed' ? 'Checkout closed' : 'Payment status pending'} description={paymentStage === 'summary' ? 'Review the appointment and amount before continuing to secure checkout.' : paymentStage === 'success' ? 'The server has verified payment and appointment confirmation.' : 'Payment and appointment statuses are based on the server response.'} variant={paymentStage === 'success' ? 'success' : paymentStage === 'failure' || paymentStage === 'initialization-error' ? 'error' : 'default'} closeOnBackdrop={!paymentBusy} closeOnEscape={!paymentBusy} footer={<>
      {paymentStage === 'summary' ? <><DialogAction variant="secondary" disabled={paymentBusy} onClick={() => setPaymentDialogOpen(false)}>Cancel</DialogAction><DialogAction disabled={paymentBusy} onClick={() => void pay()}>{paymentBusy ? 'Preparing checkout…' : 'Continue to secure payment'}</DialogAction></> : null}
      {paymentStage === 'processing' ? <DialogAction disabled onClick={() => undefined}>Processing…</DialogAction> : null}
      {paymentStage === 'success' ? <DialogAction onClick={() => setPaymentDialogOpen(false)}>Done</DialogAction> : null}
      {!['summary', 'processing', 'success'].includes(paymentStage) ? <><DialogAction variant="secondary" onClick={() => setPaymentDialogOpen(false)}>Close</DialogAction>{paymentPresentation?.retryAvailable ? <DialogAction onClick={() => { setPaymentStage('summary'); setPaymentDialogError(''); }}>Retry payment</DialogAction> : null}</> : null}
    </>}>
      {appointment ? <PatientPaymentSummary appointment={appointment} payment={payment} amountMinor={paymentOrderAmount} /> : null}
      {paymentStage === 'processing' ? <p role="status" aria-live="polite" className="m-0 text-sm text-text-secondary">Preparing secure checkout or waiting for the server payment result…</p> : null}
      {paymentStage === 'dismissed' ? <p className="mb-0 mt-3 text-sm text-text-secondary">Checkout was closed. The latest payment status was checked automatically.</p> : null}
      {paymentDialogError ? <p role="alert" className="mt-3 rounded-md border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{paymentDialogError}</p> : null}
    </Dialog>
  </>;
}
