import { Link } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { PatientAppointmentStatusBadge } from '@/features/patient/components/PatientAppointmentStatusBadge';
import type { PatientAppointment } from '@/shared/types';

function displayDate(localDate: string) {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${localDate}T12:00:00`));
}

function relativeDate(localDate: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const [year, month, day] = localDate.split('-').map(Number);
  const [todayYear, todayMonth, todayDay] = [Number(values.year), Number(values.month), Number(values.day)];
  const daysAway = (Date.UTC(year, month - 1, day) - Date.UTC(todayYear, todayMonth - 1, todayDay)) / 86_400_000;
  if (daysAway === 0) return 'Today';
  if (daysAway === 1) return 'Tomorrow';
  if (daysAway > 1 && daysAway < 31) return `In ${daysAway} days`;
  if (daysAway === -1) return 'Yesterday';
  if (daysAway < -1 && daysAway > -31) return `${Math.abs(daysAway)} days ago`;
  return null;
}

function displayFee(appointment: PatientAppointment) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: appointment.feeCurrency }).format(appointment.feeAmountMinor / 100);
}

function displayHoldExpiry(appointment: PatientAppointment) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(appointment.holdExpiresAt));
}

function appointmentStatusContext(appointment: PatientAppointment) {
  const request = appointment.cancellationRequest;
  if (request?.status === 'PENDING_REVIEW') return { message: 'Cancellation request is under clinic review. The appointment remains confirmed until the clinic decides.', tone: 'warning' as const };
  if (request?.status === 'REJECTED') return { message: `Cancellation request declined${request.reviewReason ? `: ${request.reviewReason}` : '. The appointment remains confirmed.'}`, tone: 'warning' as const };
  if (request && ['APPROVED', 'AUTO_APPROVED'].includes(request.status)) return { message: request.refundAmountMinor > 0 ? `Cancellation approved. ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: appointment.feeCurrency }).format(request.refundAmountMinor / 100)} refund credited to your wallet.` : 'Cancellation approved. No refund was due for this appointment.', tone: 'neutral' as const };
  if (appointment.status === 'PENDING_PAYMENT') return appointment.holdExpired
    ? { message: 'Payment hold expired. This appointment is not confirmed; open details to review your options.', tone: 'neutral' as const }
    : { message: `Complete payment by ${displayHoldExpiry(appointment)} to confirm this appointment.`, tone: 'warning' as const };
  if (appointment.status === 'CONFIRMED') {
    if (appointment.changeWindowOpen && appointment.rescheduleCount < 1) return { message: 'Confirmed. You can reschedule once before the change window closes.', tone: 'positive' as const };
    if (!appointment.changeWindowOpen) return { message: 'Confirmed. The rescheduling window has closed; contact the clinic if you need help.', tone: 'neutral' as const };
    return { message: 'Confirmed. Your one allowed reschedule has already been used.', tone: 'neutral' as const };
  }
  if (appointment.status === 'COMPLETED') return { message: 'Visit completed. Open details to review your visit outcome and follow-up.', tone: 'positive' as const };
  return null;
}

function contextStyle(tone: 'warning' | 'neutral' | 'positive') {
  if (tone === 'warning') return 'border-warning/20 bg-warning-soft/50 text-warning';
  if (tone === 'positive') return 'border-success/20 bg-success-soft/50 text-success';
  return 'border-border bg-page/60 text-text-secondary';
}

export function PatientAppointmentCard({ appointment }: { appointment: PatientAppointment }) {
  const context = appointmentStatusContext(appointment);
  const dateLabel = relativeDate(appointment.localDate, appointment.timeZone);
  const actionLabel = appointment.status === 'PENDING_PAYMENT' && !appointment.holdExpired ? 'Pay now' : appointment.status === 'COMPLETED' ? 'View visit' : appointment.status === 'CANCELLED' ? 'Cancellation details' : 'Appointment details';

  return <article id={`appointment-${appointment.appointmentId}`} className="flex min-w-0 flex-col rounded-xl border border-border bg-surface-elevated p-4 shadow-sm transition-shadow hover:shadow-md focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus sm:p-5">
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="m-0 wrap-break-word text-base font-semibold text-text-primary">{appointment.doctorName}</h2><p className="mb-0 mt-1 wrap-break-word text-sm text-text-secondary">{appointment.clinicName}</p></div><PatientAppointmentStatusBadge appointment={appointment} /></div>
    <div className="mt-4 rounded-lg bg-page/70 p-3 text-sm"><span className="block text-xs text-text-muted">Date and time</span><p className="m-0 mt-0.5 font-medium text-text-primary">{dateLabel ? <><span className="mr-1.5 font-semibold text-primary-hover">{dateLabel}</span>· </> : null}{displayDate(appointment.localDate)}</p><p className="mb-0 mt-0.5 text-xs text-text-secondary">{appointment.localStartTime}–{appointment.localEndTime} · {appointment.timeZone}</p></div>
    {context ? <p className={`mb-0 mt-3 rounded-md border px-3 py-2 text-xs leading-relaxed ${contextStyle(context.tone)}`}>{context.message}</p> : null}
    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4"><div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted"><span>Fee: {displayFee(appointment)}</span><span aria-hidden="true">·</span><span>Ref. {appointment.reference}</span></div><Link to={`/patient/appointments/${encodeURIComponent(appointment.appointmentId)}`}><Button type="button" size="sm">{actionLabel}</Button></Link></div>
  </article>;
}
