import type { ReactNode } from 'react';
import { Card } from '@/components/atoms/Card';
import { DetailList } from '@/components/molecules/DetailList';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { PatientAppointmentStatusBadge } from '@/features/patient/components/PatientAppointmentStatusBadge';
import type { PatientAppointment } from '@/shared/types';

export function PatientAppointmentOverviewCard({ appointment, currentTime, calendarUrl, children }: { appointment: PatientAppointment; currentTime: number; calendarUrl: string; children: ReactNode }) {
  return <Card className="mt-0 overflow-hidden">
    <SectionHeading title={`Appointment ${appointment.reference}`} description="Your booking details at a glance." action={appointment.status === 'CONFIRMED' && new Date(appointment.startsAt).getTime() > currentTime ? <a href={calendarUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center justify-center rounded-ui bg-primary px-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Add to Google Calendar</a> : null} />
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5"><span className="text-xs text-text-muted">Reference · {appointment.reference}</span><PatientAppointmentStatusBadge appointment={appointment} /></div>
    <DetailList items={[
      ['Clinic', appointment.clinicName], ['Doctor', appointment.doctorName], ['Date', new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${appointment.localDate}T12:00:00`))],
      ['Time', `${appointment.localStartTime}–${appointment.localEndTime} (${appointment.timeZone})`],
      ['Booking created', new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(appointment.createdAt))],
      ...(appointment.status === 'PENDING_PAYMENT' ? [['Payment hold expires', new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(appointment.holdExpiresAt))] as [string, string]] : []),
    ]} />
    {children}
  </Card>;
}
