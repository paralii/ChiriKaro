import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { EmptyState } from '@/components/molecules/EmptyState';
import { ListPagination } from '@/components/molecules/ListPagination';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { PatientAppointmentStatusBadge } from '@/features/patient/components/PatientAppointmentStatusBadge';
import { appointmentService } from '@/features/patient/services/appointmentService';
import { getErrorMessage } from '@/shared/lib/http';
import type { PatientAppointment } from '@/shared/types';

type AppointmentFilter = 'all' | 'upcoming' | 'past' | 'cancelled' | 'payment';
type AppointmentSort = 'upcoming' | 'booked' | 'history';
const PAGE_SIZE = 8;

function isUpcoming(appointment: PatientAppointment) {
  return appointment.status === 'CONFIRMED' && new Date(appointment.startsAt).getTime() >= Date.now();
}

function displayDate(localDate: string) {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${localDate}T12:00:00`));
}

function localDateInZone(timeZone: string, date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function relativeDate(localDate: string, timeZone: string) {
  const today = localDateInZone(timeZone, new Date());
  const [year, month, day] = localDate.split('-').map(Number);
  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);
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
  if (request && ['APPROVED', 'AUTO_APPROVED'].includes(request.status)) {
    return { message: request.refundAmountMinor > 0 ? `Cancellation approved. ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: appointment.feeCurrency }).format(request.refundAmountMinor / 100)} refund credited to your wallet.` : 'Cancellation approved. No refund was due for this appointment.', tone: 'neutral' as const };
  }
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

function statusContextStyle(tone: 'warning' | 'neutral' | 'positive') {
  if (tone === 'warning') return 'border-warning/20 bg-warning-soft/50 text-warning';
  if (tone === 'positive') return 'border-success/20 bg-success-soft/50 text-success';
  return 'border-border bg-page/60 text-text-secondary';
}

export default function PatientAppointmentsPage() {
  const [searchParams] = useSearchParams();
  const focusAppointmentId = searchParams.get('appointmentId') ?? '';
  const [appointments, setAppointments] = useState<PatientAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeFilter, setActiveFilter] = useState<AppointmentFilter>('all');
  const [activeSort, setActiveSort] = useState<AppointmentSort>('upcoming');
  const [currentPage, setCurrentPage] = useState(1);

  const filteredAppointments = appointments.filter((appointment) => {
    if (activeFilter === 'upcoming') return isUpcoming(appointment);
    if (activeFilter === 'past') return appointment.status === 'COMPLETED';
    if (activeFilter === 'cancelled') return appointment.status === 'CANCELLED';
    if (activeFilter === 'payment') return appointment.status === 'PENDING_PAYMENT';
    return true;
  }).sort((a, b) => {
    if (activeSort === 'booked') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (activeSort === 'history') return new Date(b.changeHistory[0]?.changedAt ?? b.createdAt).getTime() - new Date(a.changeHistory[0]?.changedAt ?? a.createdAt).getTime();
    const aUpcoming = isUpcoming(a);
    const bUpcoming = isUpcoming(b);
    if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
    if (aUpcoming) return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    return new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime();
  });
  const pageCount = Math.ceil(filteredAppointments.length / PAGE_SIZE);
  const safePage = Math.min(currentPage, Math.max(pageCount, 1));
  const visibleAppointments = filteredAppointments.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const counts: Record<AppointmentFilter, number> = {
    all: appointments.length,
    upcoming: appointments.filter(isUpcoming).length,
    past: appointments.filter((appointment) => appointment.status === 'COMPLETED').length,
    cancelled: appointments.filter((appointment) => appointment.status === 'CANCELLED').length,
    payment: appointments.filter((appointment) => appointment.status === 'PENDING_PAYMENT').length,
  };

  useEffect(() => {
    let active = true;
    void appointmentService.list().then((result) => {
      if (!active) return;
      setAppointments(result);
      const index = result.findIndex((appointment) => appointment.appointmentId === focusAppointmentId);
      if (index >= 0) setCurrentPage(Math.floor(index / PAGE_SIZE) + 1);
    }).catch((reason: unknown) => {
      if (active) setError(getErrorMessage(reason, 'Could not load appointments.'));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [focusAppointmentId]);

  useEffect(() => {
    if (!focusAppointmentId || loading || activeFilter !== 'all') return;
    document.getElementById(`appointment-${focusAppointmentId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusAppointmentId, loading, activeFilter, currentPage, visibleAppointments.length]);

  const tabs: Array<[AppointmentFilter, string]> = [['all', 'All'], ['upcoming', 'Upcoming'], ['past', 'Completed'], ['cancelled', 'Cancelled']];

  return <Card className="overflow-hidden">
    <SectionHeading title="My appointments" description="Review your bookings and open an appointment to manage its details." />
    <div className="grid gap-4 p-4 sm:p-5">
      {error ? <NoticeError message={error} /> : null}
      {!loading && !error && appointments.length > 0 ? <div className="grid gap-3 rounded-lg border border-border bg-page/50 p-3 sm:p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="m-0 text-sm font-semibold text-text-primary">Find an appointment</p><label className="flex items-center gap-2 text-xs font-medium text-text-secondary" htmlFor="appointment-sort">Sort by<select id="appointment-sort" value={activeSort} onChange={(event) => { setActiveSort(event.target.value as AppointmentSort); setCurrentPage(1); }} className="min-h-9 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"><option value="upcoming">Upcoming date</option><option value="booked">Recently booked</option><option value="history">Recent updates</option></select></label></div>
        <nav aria-label="Appointment filters" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">{tabs.map(([filter, label]) => <button key={filter} type="button" aria-pressed={activeFilter === filter} onClick={() => { setActiveFilter(filter); setCurrentPage(1); }} className={`min-h-10 shrink-0 rounded-md border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${activeFilter === filter ? 'border-primary bg-primary-soft text-primary-hover' : 'border-border bg-surface text-text-secondary hover:bg-page'}`}>{label}<span className="ml-2 text-xs text-text-muted">{counts[filter]}</span></button>)}</nav>
      </div> : null}

      {loading ? <div aria-busy="true" className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, index) => <div key={index} className="animate-pulse rounded-xl border border-border p-4"><div className="h-5 w-2/3 rounded bg-page" /><div className="mt-3 h-4 w-4/5 rounded bg-page" /><div className="mt-6 h-10 rounded bg-page" /></div>)}</div> : null}
      {!loading && !error && appointments.length === 0 ? <div className="rounded-xl border border-border bg-surface"><EmptyState><p className="m-0 font-semibold text-text-secondary">You don’t have appointment requests yet.</p><Link to="/patient/clinics" className="mt-3 inline-flex rounded-sm font-semibold text-primary-hover underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Find a dentist</Link></EmptyState></div> : null}
      {!loading && !error && appointments.length > 0 && filteredAppointments.length === 0 ? <div className="rounded-xl border border-border bg-surface"><EmptyState><p className="m-0">{activeFilter === 'upcoming' ? 'You have no upcoming appointments.' : activeFilter === 'past' ? 'Completed visits will appear here.' : activeFilter === 'cancelled' ? 'You have no cancelled appointments.' : 'You have no appointments with payment activity.'}</p></EmptyState></div> : null}

      {!loading && !error && visibleAppointments.length ? <div className="grid items-stretch gap-4 lg:grid-cols-2">
        {visibleAppointments.map((appointment) => {
          const context = appointmentStatusContext(appointment);
          const dateLabel = relativeDate(appointment.localDate, appointment.timeZone);
          const actionLabel = appointment.status === 'PENDING_PAYMENT' && !appointment.holdExpired ? 'Pay now' : appointment.status === 'COMPLETED' ? 'View visit' : appointment.status === 'CANCELLED' ? 'Cancellation details' : 'Appointment details';
          return <article id={`appointment-${appointment.appointmentId}`} key={appointment.appointmentId} className="flex min-w-0 flex-col rounded-xl border border-border bg-surface-elevated p-4 shadow-sm transition-shadow hover:shadow-md focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus sm:p-5">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="m-0 wrap-break-word text-base font-semibold text-text-primary">{appointment.doctorName}</h2><p className="mb-0 mt-1 wrap-break-word text-sm text-text-secondary">{appointment.clinicName}</p></div><PatientAppointmentStatusBadge appointment={appointment} /></div>
            <div className="mt-4 rounded-lg bg-page/70 p-3 text-sm"><span className="block text-xs text-text-muted">Date and time</span><p className="m-0 mt-0.5 font-medium text-text-primary">{dateLabel ? <><span className="mr-1.5 font-semibold text-primary-hover">{dateLabel}</span>· </> : null}{displayDate(appointment.localDate)}</p><p className="mb-0 mt-0.5 text-xs text-text-secondary">{appointment.localStartTime}–{appointment.localEndTime} · {appointment.timeZone}</p></div>
            {context ? <p className={`mb-0 mt-3 rounded-md border px-3 py-2 text-xs leading-relaxed ${statusContextStyle(context.tone)}`}>{context.message}</p> : null}
            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4"><div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted"><span>Fee: {displayFee(appointment)}</span><span aria-hidden="true">·</span><span>Ref. {appointment.reference}</span></div><Link to={`/patient/appointments/${encodeURIComponent(appointment.appointmentId)}`}><Button type="button" size="sm">{actionLabel}</Button></Link></div>
        </article>;
        })}
      </div> : null}

      {!loading && !error && filteredAppointments.length > 0 ? <div className="overflow-hidden rounded-lg border border-border bg-surface-elevated"><ListPagination page={safePage} totalPages={pageCount} totalItems={filteredAppointments.length} busy={loading} size="sm" onPageChange={setCurrentPage} /></div> : null}
    </div>
  </Card>;
}

function NoticeError({ message }: { message: string }) {
  return <p role="alert" className="m-0 rounded-md border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{message}</p>;
}
