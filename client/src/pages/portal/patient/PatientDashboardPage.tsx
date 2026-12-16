import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Skeleton } from '@/components/atoms/Skeleton';
import { Notices } from '@/components/molecules/Notices';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { PatientAppointmentStatusBadge } from '@/features/patient/components/PatientAppointmentStatusBadge';
import { PatientDoctorRecommendations } from '@/features/patient/components/PatientDoctorRecommendations';
import { PatientQueueWidget } from '@/features/patient/components/PatientQueueWidget';
import { appointmentService } from '@/features/patient/services/appointmentService';
import { getErrorMessage } from '@/shared/lib/http';
import { useAppSelector } from '@/store/hooks';
import type { PatientAppointment } from '@/shared/types';

function appointmentTime(appointment: PatientAppointment) {
  const [year, month, day] = appointment.localDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(date);
}

function quickAction(to: string, icon: string, label: string) {
  return <Link to={to} className="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-text-primary transition-colors duration-interactive hover:bg-primary-soft">
    <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-primary-soft text-sm text-primary transition-colors group-hover:bg-surface-elevated">{icon}</span>
    <span className="flex-1">{label}</span><span aria-hidden="true" className="text-primary transition-transform group-hover:translate-x-0.5">&#8594;</span>
  </Link>;
}

export default function PatientDashboardPage() {
  const user = useAppSelector((state) => state.auth.user)!;
  const [appointments, setAppointments] = useState<PatientAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void appointmentService.list().then((result) => { if (active) setAppointments(result); })
      .catch((reason: unknown) => { if (active) setError(getErrorMessage(reason, 'Could not load your appointments.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const upcoming = useMemo(() => appointments
    .filter((item) => item.status === 'CONFIRMED' || (item.status === 'PENDING_PAYMENT' && !item.holdExpired))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 4), [appointments]);
  const nextAppointment = upcoming[0];
  const laterAppointments = upcoming.slice(1);
  const attentionItems = appointments.filter((item) => item.status === 'PENDING_PAYMENT' && !item.holdExpired);
  const hasPastAppointments = appointments.some((item) => item.status === 'COMPLETED' || item.status === 'CANCELLED');

  return <div className="min-w-0 space-y-4 overflow-x-clip sm:space-y-5">
    <Notices error={error} />
    <header className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface-elevated p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
      <div><p className="m-0 text-xs font-semibold tracking-[0.12em] text-secondary">PATIENT OVERVIEW</p><h1 className="mt-1 mb-0 text-xl font-semibold tracking-tight text-text-primary sm:text-2xl">Good to see you, {user.name.split(' ')[0]}</h1><p className="m-0 mt-1 text-sm text-text-secondary">Your appointments and care, at a glance.</p></div>
      <Link to="/patient/clinics" className="shrink-0"><Button size="sm">Book an appointment <span aria-hidden="true">&#8594;</span></Button></Link>
    </header>

    {attentionItems.length > 0 ? <Card className="mt-0 min-w-0 overflow-hidden border-warning/25 shadow-sm">
      <SectionHeading title="Needs your attention" description="Complete payment before these booking holds expire." />
      <div className="divide-y divide-border">{attentionItems.map((appointment) => <div key={appointment.appointmentId} className="flex min-w-0 flex-col gap-3 bg-warning-soft/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="m-0 break-word text-sm font-semibold text-text-primary">{appointment.clinicName}</p><p className="mb-0 mt-1 text-sm text-text-secondary">{appointmentTime(appointment)} · {appointment.localStartTime}</p></div><Link className="shrink-0" to={`/patient/appointments?appointmentId=${encodeURIComponent(appointment.appointmentId)}`}><Button size="sm">Complete payment</Button></Link></div>)}</div>
    </Card> : null}

    <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(15rem,0.85fr)]">
      <div className="grid min-w-0 content-start gap-4">
        <PatientQueueWidget />
        <Card className="mt-0 min-w-0 overflow-hidden shadow-sm">
          <SectionHeading title="Next appointment" description="Your next visit and anything you need to do." />
          <div className="p-3 sm:p-4">
            {loading ? <div role="status" aria-label="Loading next appointment" aria-busy="true" className="grid grid-cols-[4.5rem_1fr] gap-3 rounded-lg border border-border p-3 sm:grid-cols-[5rem_1fr_auto] sm:p-4"><span className="sr-only">Loading your appointments…</span><Skeleton className="h-20 w-full" /><div className="grid content-center gap-2"><Skeleton className="h-5 w-3/5" /><Skeleton className="h-4 w-4/5" /><Skeleton className="h-3 w-2/5" /></div><Skeleton className="col-span-2 h-9 w-full sm:col-span-1 sm:w-24" /></div> : null}
            {!loading && nextAppointment ? <article className="overflow-hidden rounded-lg border border-border bg-surface transition-colors duration-interactive hover:border-primary/25">
              <div className="grid min-w-0 grid-cols-[4.5rem_minmax(0,1fr)] gap-3 p-3 sm:grid-cols-[5rem_minmax(0,1fr)_auto] sm:gap-4 sm:p-4">
                <div className="flex flex-col items-center justify-center rounded-lg bg-primary-soft px-2 py-3 text-center text-primary-hover"><span className="text-[10px] font-bold uppercase tracking-wider">{new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(new Date(`${nextAppointment.localDate}T00:00:00Z`))}</span><strong className="mt-0.5 text-2xl leading-none font-semibold">{new Intl.DateTimeFormat('en-IN', { day: '2-digit', timeZone: 'UTC' }).format(new Date(`${nextAppointment.localDate}T00:00:00Z`))}</strong><span className="mt-1 text-[10px] font-medium">{new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${nextAppointment.localDate}T00:00:00Z`))}</span></div>
                <div className="min-w-0 self-center"><div className="flex flex-wrap items-center gap-2"><h2 className="m-0 break-word text-base font-semibold text-text-primary">{nextAppointment.doctorName}</h2><PatientAppointmentStatusBadge appointment={nextAppointment} /></div><p className="mb-0 mt-1 break-word text-sm text-text-secondary">{nextAppointment.clinicName}</p><p className="mb-0 mt-1 text-xs font-medium text-text-muted">{nextAppointment.localStartTime}–{nextAppointment.localEndTime} <span className="px-1 text-border-strong">·</span> Ref {nextAppointment.reference}</p></div>
                <div className="col-span-2 flex items-center justify-between gap-3 border-t border-border pt-3 sm:col-span-1 sm:flex-col sm:items-end sm:justify-center sm:border-l sm:border-t-0 sm:pt-0 sm:pl-4"><div className="text-left sm:text-right"><span className="block text-[10px] font-semibold uppercase tracking-wide text-text-muted">Consultation fee</span><strong className="mt-0.5 block text-sm font-semibold text-text-primary">{new Intl.NumberFormat('en-IN', { style: 'currency', currency: nextAppointment.feeCurrency }).format(nextAppointment.feeAmountMinor / 100)}</strong></div><Link className="shrink-0" to={`/patient/appointments?appointmentId=${encodeURIComponent(nextAppointment.appointmentId)}`}><Button size="sm">{nextAppointment.status === 'PENDING_PAYMENT' ? 'Pay now' : 'Details'}</Button></Link></div>
              </div>
              {nextAppointment.status === 'PENDING_PAYMENT' ? <p className="m-0 border-t border-warning/20 bg-warning-soft px-3 py-2 text-xs font-medium text-warning sm:px-4">Payment is needed to confirm this appointment.</p> : null}
            </article> : null}
            {!loading && !nextAppointment ? <div className="relative overflow-hidden rounded-lg bg-[linear-gradient(125deg,#eef2ff,#f8faff_62%,#eef7f5)] p-4 sm:p-5"><span aria-hidden="true" className="absolute -top-14 -right-8 size-36 rounded-full border-18 border-white/45" /><div className="relative flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="m-0 text-xs font-semibold tracking-[0.12em] text-secondary">A FRESH START</p><p className="mt-1 mb-0 text-lg font-semibold tracking-tight text-text-primary">Your next visit starts here</p><p className="mb-0 mt-1 max-w-md text-sm leading-relaxed text-text-secondary">{hasPastAppointments ? 'Whenever you’re ready, find a dentist and book a time that works for you.' : 'Find a clinic, choose a dentist, and book a time that works for you.'}</p></div><Link to="/patient/clinics" className="relative shrink-0"><Button size="sm">Find a clinic <span aria-hidden="true">&#8594;</span></Button></Link></div>{!hasPastAppointments ? <div className="relative mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-primary/10 pt-3 text-xs font-medium text-text-muted"><span>01&nbsp; Browse clinics</span><span>02&nbsp; Choose a dentist</span><span>03&nbsp; Pick a time</span></div> : null}</div> : null}
          </div>
        </Card>

        <Card className="mt-0 min-w-0 overflow-hidden shadow-sm">
          <SectionHeading title="Upcoming appointments" description="Your next confirmed visits." action={upcoming.length > 0 ? <Link to="/patient/appointments" className="text-sm font-semibold text-primary-hover hover:underline">View all</Link> : null} />
          <div className="divide-y divide-border">
            {loading ? <div role="status" aria-label="Loading appointments" aria-busy="true" className="grid gap-3 px-4 py-4"><span className="sr-only">Loading appointments…</span>{Array.from({ length: 3 }, (_, index) => <div key={index} className="grid gap-2 border-b border-border pb-3 sm:grid-cols-[1fr_auto] sm:items-center"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>)}</div> : null}
            {!loading && laterAppointments.length > 0 ? laterAppointments.map((appointment) => <Link key={appointment.appointmentId} to={`/patient/appointments?appointmentId=${encodeURIComponent(appointment.appointmentId)}`} className="flex min-w-0 flex-col gap-2 px-4 py-3 transition-colors duration-interactive hover:bg-page sm:flex-row sm:items-center sm:justify-between sm:px-5"><div className="min-w-0"><p className="m-0 break-word text-sm font-semibold text-text-primary">{appointment.clinicName}</p><p className="mb-0 mt-1 break-word text-sm text-text-secondary">{appointment.doctorName} · {appointmentTime(appointment)} · {appointment.localStartTime}</p></div><PatientAppointmentStatusBadge appointment={appointment} /></Link>) : null}
            {!loading && laterAppointments.length === 0 ? <div className="m-3 flex flex-col gap-3 rounded-lg bg-surface p-4 sm:m-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="m-0 text-sm font-semibold text-text-primary">{nextAppointment ? 'You’re all caught up' : hasPastAppointments ? 'Your care journey is ready to continue' : 'Your appointment list is clear'}</p><p className="mb-0 mt-1 text-sm text-text-secondary">{nextAppointment ? 'There are no other upcoming visits scheduled.' : hasPastAppointments ? 'Your past visits are saved in appointment history.' : 'Once you book a visit, you’ll find the details here.'}</p></div>{!nextAppointment ? <Link to={hasPastAppointments ? '/patient/appointments' : '/patient/clinics'} className="shrink-0 text-sm font-semibold text-primary-hover hover:underline">{hasPastAppointments ? 'View history' : 'Browse clinics'} &#8594;</Link> : null}</div> : null}
          </div>
        </Card>
      </div>

      <div className="grid min-w-0 content-start gap-4">
        <Card className="mt-0 min-w-0 overflow-hidden shadow-sm">
          <SectionHeading title="Quick actions" description="Your care, one step away." />
          <nav aria-label="Patient quick actions" className="grid gap-1.5 p-3 sm:p-4">
            {quickAction('/patient/clinics', '⌕', 'Find a clinic')}
            {quickAction('/patient/appointments', '▣', 'Appointments')}
            {quickAction('/patient/prescriptions', '＋', 'Prescriptions')}
          </nav>
        </Card>

        <Card className="mt-0 min-w-0 overflow-hidden border-primary/10 bg-[linear-gradient(145deg,#eff3ff,#fff)] shadow-sm">
          <div className="p-4 sm:p-5"><p className="m-0 text-xs font-semibold tracking-[0.12em] text-secondary">FIND YOUR NEXT VISIT</p><h2 className="mt-2 mb-1 text-lg font-semibold text-text-primary">Care that fits your schedule</h2><p className="mb-4 mt-1 text-sm leading-relaxed text-text-secondary">Browse clinics, compare dentists and available appointment times.</p><Link to="/patient/clinics"><Button size="sm" className="w-full">Explore clinics <span aria-hidden="true">&#8594;</span></Button></Link></div>
        </Card>
        <PatientDoctorRecommendations />
      </div>
    </div>
  </div>;
}
