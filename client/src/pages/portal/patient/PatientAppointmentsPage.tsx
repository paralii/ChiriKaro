import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PatientAppointmentFilters, type AppointmentFilter, type AppointmentSort } from '@/features/patient/components/PatientAppointmentFilters';
import { PatientAppointmentList } from '@/features/patient/components/PatientAppointmentList';
import { appointmentService } from '@/features/patient/services/appointmentService';
import { getErrorMessage } from '@/shared/lib/http';
import type { PatientAppointment } from '@/shared/types';

const PAGE_SIZE = 8;

function isUpcoming(appointment: PatientAppointment) {
  return appointment.status === 'CONFIRMED' && new Date(appointment.startsAt).getTime() >= Date.now();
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

  return <div className="grid gap-4">
    {!loading && !error && appointments.length > 0 ? <PatientAppointmentFilters activeFilter={activeFilter} activeSort={activeSort} counts={counts} onFilterChange={(filter) => { setActiveFilter(filter); setCurrentPage(1); }} onSortChange={(sort) => { setActiveSort(sort); setCurrentPage(1); }} /> : null}
    <PatientAppointmentList loading={loading} error={error} appointments={appointments} totalItems={filteredAppointments.length} visibleAppointments={visibleAppointments} activeFilter={activeFilter} page={safePage} totalPages={pageCount} onPageChange={setCurrentPage} />
  </div>;
}
