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
const PAGE_SIZE = 8;

function isUpcoming(appointment: PatientAppointment) {
  return appointment.status === 'CONFIRMED' && new Date(appointment.startsAt).getTime() >= Date.now();
}

function displayDate(localDate: string) {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${localDate}T12:00:00`));
}

function displayFee(appointment: PatientAppointment) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: appointment.feeCurrency }).format(appointment.feeAmountMinor / 100);
}

export default function PatientAppointmentsPage() {
  const [searchParams] = useSearchParams();
  const focusAppointmentId = searchParams.get('appointmentId') ?? '';
  const [appointments, setAppointments] = useState<PatientAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeFilter, setActiveFilter] = useState<AppointmentFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);

  const filteredAppointments = appointments.filter((appointment) => {
    if (activeFilter === 'upcoming') return isUpcoming(appointment);
    if (activeFilter === 'past') return appointment.status === 'COMPLETED';
    if (activeFilter === 'cancelled') return appointment.status === 'CANCELLED';
    if (activeFilter === 'payment') return appointment.status === 'PENDING_PAYMENT';
    return true;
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
      {!loading && !error ? <nav aria-label="Appointment filters" className="-mx-1 flex gap-2 overflow-x-auto border-b border-border px-1 pb-3">
        {tabs.map(([filter, label]) => <button key={filter} type="button" aria-pressed={activeFilter === filter} onClick={() => { setActiveFilter(filter); setCurrentPage(1); }} className={`min-h-10 shrink-0 rounded-md border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${activeFilter === filter ? 'border-primary bg-primary-soft text-primary-hover' : 'border-border bg-surface text-text-secondary hover:bg-page'}`}>{label}<span className="ml-2 text-xs text-text-muted">{counts[filter]}</span></button>)}
      </nav> : null}

      {loading ? <div aria-busy="true" className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, index) => <div key={index} className="animate-pulse rounded-xl border border-border p-4"><div className="h-5 w-2/3 rounded bg-page" /><div className="mt-3 h-4 w-4/5 rounded bg-page" /><div className="mt-6 h-10 rounded bg-page" /></div>)}</div> : null}
      {!loading && !error && appointments.length === 0 ? <div className="rounded-xl border border-border bg-surface"><EmptyState><p className="m-0 font-semibold text-text-secondary">You don’t have appointment requests yet.</p><Link to="/patient/clinics" className="mt-3 inline-flex rounded-sm font-semibold text-primary-hover underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Find a dentist</Link></EmptyState></div> : null}
      {!loading && !error && appointments.length > 0 && filteredAppointments.length === 0 ? <div className="rounded-xl border border-border bg-surface"><EmptyState><p className="m-0">{activeFilter === 'upcoming' ? 'You have no upcoming appointments.' : activeFilter === 'past' ? 'Completed visits will appear here.' : activeFilter === 'cancelled' ? 'You have no cancelled appointments.' : 'You have no appointments with payment activity.'}</p></EmptyState></div> : null}

      {!loading && !error && visibleAppointments.length ? <div className="grid items-stretch gap-4 lg:grid-cols-2">
        {visibleAppointments.map((appointment) => <article id={`appointment-${appointment.appointmentId}`} key={appointment.appointmentId} className="flex min-w-0 flex-col rounded-xl border border-border bg-surface-elevated p-4 shadow-sm transition-shadow hover:shadow-md focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus sm:p-5">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="m-0 break-words text-base font-semibold text-text-primary">{appointment.doctorName}</h2><p className="mb-0 mt-1 break-words text-sm text-text-secondary">{appointment.clinicName}</p></div><PatientAppointmentStatusBadge appointment={appointment} /></div>
          <div className="mt-4 grid gap-2 rounded-lg bg-page/70 p-3 text-sm sm:grid-cols-2"><div><span className="block text-xs text-text-muted">Date and time</span><span className="mt-0.5 block font-medium text-text-primary">{displayDate(appointment.localDate)}</span><span className="mt-0.5 block text-xs text-text-secondary">{appointment.localStartTime}–{appointment.localEndTime} · {appointment.timeZone}</span></div><div className="sm:text-right"><span className="block text-xs text-text-muted">Consultation fee</span><span className="mt-0.5 block font-semibold text-text-primary">{displayFee(appointment)}</span><span className="mt-0.5 block break-all text-xs text-text-secondary">Ref. {appointment.reference}</span></div></div>
          {appointment.status === 'PENDING_PAYMENT' ? <p className={`mb-0 mt-3 text-xs ${appointment.holdExpired ? 'text-text-muted' : 'text-warning'}`}>{appointment.holdExpired ? 'Payment hold expired. Open details to review.' : 'Payment is needed to confirm this appointment.'}</p> : null}
          {appointment.cancellationRequest?.status === 'PENDING_REVIEW' ? <p className="mb-0 mt-3 text-xs text-warning">Cancellation request is awaiting clinic review. Your appointment remains confirmed for now.</p> : null}
          <div className="mt-auto flex items-center justify-between gap-3 pt-4"><span className="text-xs text-text-muted">{appointment.status === 'COMPLETED' ? 'View your completed visit' : 'View details and available actions'}</span><Link to={`/patient/appointments/${encodeURIComponent(appointment.appointmentId)}`}><Button type="button" size="sm">Appointment details</Button></Link></div>
        </article>)}
      </div> : null}

      {!loading && !error && filteredAppointments.length > 0 ? <div className="overflow-hidden rounded-lg border border-border bg-surface-elevated"><ListPagination page={safePage} totalPages={pageCount} totalItems={filteredAppointments.length} busy={loading} size="sm" onPageChange={setCurrentPage} /></div> : null}
    </div>
  </Card>;
}

function NoticeError({ message }: { message: string }) {
  return <p role="alert" className="m-0 rounded-md border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{message}</p>;
}
