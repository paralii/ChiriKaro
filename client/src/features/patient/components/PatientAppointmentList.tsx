import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/molecules/EmptyState';
import { ListPagination } from '@/components/molecules/ListPagination';
import { PatientAppointmentCard } from '@/features/patient/components/PatientAppointmentCard';
import type { PatientAppointment } from '@/shared/types';
import type { AppointmentFilter } from '@/features/patient/components/PatientAppointmentFilters';

export function PatientAppointmentList({ loading, error, appointments, totalItems, visibleAppointments, activeFilter, page, totalPages, onPageChange }: {
  loading: boolean;
  error: string;
  appointments: PatientAppointment[];
  totalItems: number;
  visibleAppointments: PatientAppointment[];
  activeFilter: AppointmentFilter;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (error) return <p role="alert" className="m-0 rounded-md border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</p>;
  if (loading) return <div aria-busy="true" className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, index) => <div key={index} className="animate-pulse rounded-xl border border-border p-4"><div className="h-5 w-2/3 rounded bg-page" /><div className="mt-3 h-4 w-4/5 rounded bg-page" /><div className="mt-6 h-10 rounded bg-page" /></div>)}</div>;
  if (!appointments.length) return <div className="rounded-xl border border-border bg-surface"><EmptyState><p className="m-0 font-semibold text-text-secondary">You don’t have appointment requests yet.</p><Link to="/patient/clinics" className="mt-3 inline-flex rounded-sm font-semibold text-primary-hover underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Find a dentist</Link></EmptyState></div>;
  if (!visibleAppointments.length) return <div className="rounded-xl border border-border bg-surface"><EmptyState><p className="m-0">{activeFilter === 'upcoming' ? 'You have no upcoming appointments.' : activeFilter === 'past' ? 'Completed visits will appear here.' : activeFilter === 'cancelled' ? 'You have no cancelled appointments.' : activeFilter === 'payment' ? 'You have no appointments with payment activity.' : 'No appointments match this view.'}</p></EmptyState></div>;

  return <div className="grid gap-4"><div className="grid items-stretch gap-4 lg:grid-cols-2">{visibleAppointments.map((appointment) => <PatientAppointmentCard key={appointment.appointmentId} appointment={appointment} />)}</div><div className="overflow-hidden rounded-lg border border-border bg-surface-elevated"><ListPagination page={page} totalPages={totalPages} totalItems={totalItems} busy={loading} size="sm" onPageChange={onPageChange} /></div></div>;
}
