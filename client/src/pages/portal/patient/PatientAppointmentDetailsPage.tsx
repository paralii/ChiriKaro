import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Dialog, DialogAction } from '@/components/atoms/Dialog';
import { Notice } from '@/components/atoms/Notice';
import { DetailList } from '@/components/molecules/DetailList';
import { PageHeading } from '@/components/molecules/PageHeading';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { PatientAppointmentStatusBadge } from '@/features/patient/components/PatientAppointmentStatusBadge';
import { PatientPaymentSummary } from '@/features/patient/components/PatientPaymentSummary';
import { getPaymentPresentation } from '@/features/patient/components/paymentPresentation';
import { appointmentService, type AppointmentPaymentStatus, type PatientRefund } from '@/features/patient/services/appointmentService';
import { publicDirectoryService } from '@/features/patient/services/publicDirectoryService';
import { getErrorMessage } from '@/shared/lib/http';
import type { DatedAvailability, PatientAppointment } from '@/shared/types';
import { isRealDate } from '@/shared/utils/validators';

type RazorpayCheckoutOptions = {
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

export default function PatientAppointmentDetailsPage() {
  const { appointmentId = '' } = useParams();
  const [appointment, setAppointment] = useState<PatientAppointment | null>(null);
  const [loadedId, setLoadedId] = useState('');
  const [error, setError] = useState<{ id: string; message: string; missing: boolean } | null>(null);
  const [payment, setPayment] = useState<AppointmentPaymentStatus | null>(null);
  const [refund, setRefund] = useState<PatientRefund | null>(null);
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [paymentStage, setPaymentStage] = useState<PaymentStage>('summary');
  const [paymentDialogError, setPaymentDialogError] = useState('');
  const [paymentOrderAmount, setPaymentOrderAmount] = useState<number | undefined>();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [availability, setAvailability] = useState<DatedAvailability | null>(null);
  const [availabilityBusy, setAvailabilityBusy] = useState(false);
  const [selectedTime, setSelectedTime] = useState('');
  const [rescheduleConfirmOpen, setRescheduleConfirmOpen] = useState(false);
  const [rescheduleBusy, setRescheduleBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const loading = loadedId !== appointmentId;
  const currentError = error?.id === appointmentId ? error : null;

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
        setError(null);
        void refreshPayment(appointmentId);
        void appointmentService.listRefunds().then((refunds) => {
          if (active) setRefund(refunds.find((item) => item.appointmentId === appointmentId) ?? null);
        }).catch(() => { if (active) setRefund(null); });
      }
    }).catch((reason: unknown) => {
      if (!active) return;
      setError({ id: appointmentId, missing: axios.isAxiosError(reason) && reason.response?.status === 404, message: getErrorMessage(reason, 'Could not load appointment details.') });
    }).finally(() => { if (active) setLoadedId(appointmentId); });
    return () => { active = false; };
  }, [appointmentId, refreshPayment]);

  const changeAppointment = async () => {
    if (!appointment || cancelBusy) return;
    setCancelBusy(true); setActionError('');
    try {
      const updated = await appointmentService.cancel(appointment.appointmentId);
      setAppointment(updated); setCancelOpen(false); setRescheduleOpen(false);
      if (updated.cancellationRefundReviewStatus === 'PENDING_REVIEW') setActionError('Appointment cancelled. You can now submit a refund request for clinic review.');
      void refreshPayment(updated.appointmentId, false);
    } catch (reason) { setActionError(getErrorMessage(reason, 'Could not cancel this appointment.')); }
    finally { setCancelBusy(false); }
  };

  const submitRefundRequest = async () => {
    if (!appointment || refundBusy || refundReason.trim().length < 3) return;
    setRefundBusy(true); setActionError('');
    try {
      const created = await appointmentService.requestRefund(appointment.appointmentId, refundReason.trim(), crypto.randomUUID());
      setRefund(created); setRefundDialogOpen(false); setRefundReason('');
      setActionError('Refund request submitted. Your clinic will review it and you’ll see status updates here.');
    } catch (reason) { setActionError(getErrorMessage(reason, 'Could not submit this refund request.')); }
    finally { setRefundBusy(false); }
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

  return <>
    <div className="mb-5"><Link to="/patient/appointments" className="text-sm font-semibold text-primary-hover underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">← Back to appointments</Link></div>
    <PageHeading eyebrow="APPOINTMENT DETAILS" title={loading ? 'Loading appointment…' : appointment ? `Appointment ${appointment.reference}` : 'Appointment details'} />
    {loading ? <Card className="p-5"><div aria-busy="true" className="grid gap-3"><div className="h-5 w-1/2 animate-pulse rounded bg-page" /><div className="h-24 animate-pulse rounded bg-page" /><span className="sr-only">Loading appointment details</span></div></Card> : null}
    {!loading && currentError ? <Card className="p-4 sm:p-5"><Notice tone={currentError.missing ? 'warning' : 'error'}>{currentError.missing ? 'This appointment could not be found.' : currentError.message}</Notice><Link to="/patient/appointments"><Button variant="secondary">Return to appointments</Button></Link></Card> : null}
    {!loading && !currentError && appointment ? <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.7fr)]">
      <Card className="mt-0 overflow-hidden"><SectionHeading title="Appointment summary" description="Keep these details handy when you contact the clinic." />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5"><span className="text-xs text-text-muted">Reference · {appointment.reference}</span><PatientAppointmentStatusBadge appointment={appointment} /></div>
        <DetailList items={[
          ['Clinic', appointment.clinicName], ['Doctor', appointment.doctorName], ['Date', formatLocalDate(appointment.localDate)],
          ['Time', `${appointment.localStartTime}–${appointment.localEndTime} (${appointment.timeZone})`],
          ['Consultation fee', new Intl.NumberFormat('en-IN', { style: 'currency', currency: appointment.feeCurrency }).format(appointment.feeAmountMinor / 100)],
          ['Appointment status', appointment.status.replaceAll('_', ' ')],
          ['Booking created', new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(appointment.createdAt))],
          ...(appointment.status === 'PENDING_PAYMENT' ? [['Payment hold expires', new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(appointment.holdExpiresAt))] as [string, string]] : []),
        ]} />
        {appointment.changeHistory.length ? <div className="border-t border-border px-4 py-4 sm:px-5"><h2 className="m-0 text-sm font-semibold text-text-primary">Change history</h2><ol className="mb-0 mt-3 grid gap-3 pl-5 text-sm text-text-secondary">{appointment.changeHistory.map((change, index) => <li key={`${change.type}-${change.changedAt}-${index}`}>{change.type === 'CANCELLED' ? 'Cancelled' : 'Rescheduled'} · previous time {change.previousLocalDate}, {change.previousLocalStartTime}–{change.previousLocalEndTime} · {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(change.changedAt))}</li>)}</ol></div> : null}
      </Card>

      <Card className="mt-0 overflow-hidden"><SectionHeading title="Payment" description="Payment and appointment confirmation are checked with the server." />
        <div className="grid gap-4 p-4 sm:p-5">
          {paymentLoading && !payment ? <p role="status" className="m-0 text-sm text-text-muted">Checking payment status…</p> : null}
          {paymentError ? <Notice tone="error">{paymentError}</Notice> : null}
          {payment ? <PatientPaymentSummary appointment={appointment} payment={payment} compact /> : null}
          {!payment && !paymentLoading ? <Notice tone="warning">Payment status is unavailable right now. Reload appointment details to check again.</Notice> : null}
          {appointment.status === 'PENDING_PAYMENT' && !appointment.holdExpired ? <Button type="button" disabled={paymentBusy} onClick={() => { setPaymentStage('summary'); setPaymentOrderAmount(undefined); setPaymentDialogError(''); setPaymentDialogOpen(true); }}>{paymentPresentation?.retryAvailable ? 'Retry secure payment' : 'Continue to secure payment'}</Button> : null}
          {appointment.status === 'PENDING_PAYMENT' && appointment.holdExpired ? <p className="m-0 text-sm text-text-secondary">This payment hold expired. Start a new booking to request another time.</p> : null}
          {appointment.status === 'CANCELLED' ? <p className="m-0 text-sm text-text-secondary">Payment details and refund request status are shown here.</p> : null}
        </div>
      </Card>

      <Card className="mt-0 overflow-hidden lg:col-span-2"><SectionHeading title="Manage appointment" description="Available actions depend on the appointment status and clinic schedule." />
        <div className="grid gap-3 p-4 sm:p-5">
          {actionError ? <Notice tone={actionError.includes('cancelled') || actionError.includes('rescheduled') ? 'success' : 'error'}>{actionError}</Notice> : null}
          {appointment.status === 'CANCELLED' && payment?.paymentStatus === 'SUCCEEDED' && !refund ? <div className="grid justify-items-start gap-2"><p className="m-0 text-sm text-text-secondary">Your appointment was cancelled and payment was captured. Submit a request for your clinic to review.</p><Button type="button" size="sm" onClick={() => { setRefundReason(''); setRefundDialogOpen(true); }}>Request refund</Button></div> : null}
          {refund ? <div className="grid gap-2 rounded-md border border-border bg-page p-3"><div className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold">Refund status</span><span className="rounded-full border border-border bg-surface-elevated px-2 py-1 text-xs font-semibold">{refund.status.replaceAll('_', ' ')}</span><span className="text-sm text-text-secondary">{new Intl.NumberFormat('en-IN', { style: 'currency', currency: refund.currency }).format(refund.amountMinor / 100)}</span></div><p className="m-0 text-sm text-text-secondary">{refund.status === 'PENDING_REVIEW' ? 'Waiting for your clinic to review the request.' : refund.status === 'APPROVED' ? 'Approved by the clinic; waiting for the payment provider.' : refund.status === 'PROCESSING' ? 'The payment provider is processing the refund.' : refund.status === 'SUCCEEDED' ? 'Refund completed to the original payment method.' : refund.status === 'REJECTED' ? 'The clinic declined this request. Contact the clinic if you need help.' : 'The provider could not complete this refund. Contact the clinic for next steps.'}</p><p className="m-0 text-xs text-text-muted">Reason: {refund.reason}</p></div> : null}
          {appointment.status === 'CONFIRMED' && appointment.changeWindowOpen ? <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="secondary" onClick={() => { setActionError(''); setCancelOpen(true); }}>Cancel appointment</Button>{appointment.rescheduleCount < 1 ? <Button type="button" size="sm" variant="secondary" onClick={() => { setActionError(''); setRescheduleOpen((open) => !open); if (!rescheduleOpen) void loadAvailability(appointment.localDate); }}>{rescheduleOpen ? 'Close rescheduling' : 'Reschedule appointment'}</Button> : <span className="self-center text-xs text-text-muted">Reschedule limit used</span>}</div> : null}
          {appointment.status === 'PENDING_PAYMENT' && !appointment.holdExpired && appointment.changeWindowOpen ? <Button type="button" size="sm" variant="secondary" className="justify-self-start" onClick={() => { setActionError(''); setCancelOpen(true); }}>Cancel appointment</Button> : null}
          {appointment.status === 'CONFIRMED' && !appointment.changeWindowOpen ? <p className="m-0 text-sm text-text-muted">The cancellation and rescheduling window has closed for this appointment.</p> : null}
          {!['CONFIRMED', 'PENDING_PAYMENT'].includes(appointment.status) ? <p className="m-0 text-sm text-text-muted">No changes are available for this appointment.</p> : null}
          {rescheduleOpen ? <div className="grid gap-4 rounded-xl border border-border bg-page/60 p-4 sm:grid-cols-[minmax(12rem,18rem)_1fr] sm:p-5" aria-label="Choose a new appointment time">
            <div><label className="grid gap-1.5 text-sm font-semibold text-text-secondary">New appointment date<input type="date" required value={rescheduleDate} onChange={(event) => void loadAvailability(event.target.value)} className="min-h-11 rounded-md border border-border-strong bg-surface-elevated px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" /></label><p className="mb-0 mt-2 text-xs leading-relaxed text-text-muted">One reschedule is allowed, at least 24 hours before the appointment. The fee and payment status stay unchanged.</p></div>
            <div><p className="m-0 text-sm font-semibold text-text-secondary">Available appointment times</p>{availabilityBusy ? <p role="status" className="mb-0 mt-2 text-sm text-text-muted">Loading available times…</p> : null}{availability && !availability.slots.length ? <p className="mb-0 mt-2 text-sm text-text-muted">No available times on this date.</p> : null}{availability?.slots.length ? <div className="mt-2 flex flex-wrap gap-2">{availability.slots.map((slot) => <Button key={slot.startAt} type="button" size="sm" variant={selectedTime === slot.startAt ? 'primary' : 'secondary'} onClick={() => setSelectedTime(slot.startAt)}>{slot.localStartTime}–{slot.localEndTime}</Button>)}</div> : null}<Button type="button" size="sm" className="mt-4" disabled={!selectedTime || availabilityBusy} onClick={() => setRescheduleConfirmOpen(true)}>Review new time</Button></div>
          </div> : null}
        </div>
      </Card>
    </div> : null}

    <Dialog open={cancelOpen} onClose={() => { if (!cancelBusy) setCancelOpen(false); }} title="Cancel appointment?" description="Please review this appointment before confirming its cancellation." variant="warning" closeOnBackdrop={!cancelBusy} closeOnEscape={!cancelBusy} footer={<><DialogAction variant="secondary" disabled={cancelBusy} onClick={() => setCancelOpen(false)}>Keep appointment</DialogAction><DialogAction disabled={cancelBusy} onClick={() => void changeAppointment()}>{cancelBusy ? 'Cancelling…' : 'Confirm cancellation'}</DialogAction></>}>
      {appointment ? <div className="space-y-3 text-sm leading-relaxed text-text-secondary"><p className="m-0 font-semibold text-text-primary">{appointment.clinicName} · {appointment.doctorName}</p><p className="m-0">{formatLocalDate(appointment.localDate)} · {appointment.localStartTime}–{appointment.localEndTime}</p><p className="m-0">If payment was captured, you can submit a separate refund request after cancellation. Your clinic reviews and issues approved refunds.</p></div> : null}
    </Dialog>
    <Dialog open={refundDialogOpen} onClose={() => { if (!refundBusy) setRefundDialogOpen(false); }} title="Request a refund" description="Your clinic will review this request. Approved refunds return to the original payment method." closeOnBackdrop={!refundBusy} closeOnEscape={!refundBusy} footer={<><DialogAction variant="secondary" disabled={refundBusy} onClick={() => setRefundDialogOpen(false)}>Cancel</DialogAction><DialogAction disabled={refundBusy || refundReason.trim().length < 3} onClick={() => void submitRefundRequest()}>{refundBusy ? 'Submitting…' : 'Submit request'}</DialogAction></>}>
      <label className="grid gap-2 text-sm font-medium text-text-secondary">Reason for your request<textarea value={refundReason} maxLength={1000} rows={4} onChange={(event) => setRefundReason(event.target.value)} className="rounded-md border border-border-strong bg-surface-elevated px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" placeholder="Tell the clinic why you are requesting a refund." /></label><p className="mb-0 mt-2 text-xs text-text-muted">{refundReason.trim().length}/1000 characters</p>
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
