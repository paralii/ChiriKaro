import { Card } from '@/components/atoms/Card';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import type { PatientAppointment } from '@/shared/types';

type TimelineEvent = { at: string; title: string; detail: string };
function formatLocalDate(date: string) {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
}

export function PatientAppointmentHistoryCard({ appointment, timeline, paymentStatus }: { appointment: PatientAppointment; timeline: TimelineEvent[]; paymentStatus?: string }) {
  return <Card className="mt-0 overflow-hidden lg:col-span-2"><SectionHeading title="Appointment history" description="Review status changes and earlier scheduled times." />
    <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-2"><section><h3 className="m-0 text-sm font-semibold text-text-primary">Status timeline</h3><p className="mb-0 mt-1 text-xs text-text-muted">Appointment and cancellation events recorded so far.</p><ol className="mb-0 mt-4 grid gap-0">{timeline.map((event, index) => <li key={`${event.title}-${event.at}-${index}`} className="relative grid grid-cols-[1rem_minmax(0,1fr)] gap-3 pb-4 last:pb-0"><span aria-hidden="true" className={`relative mt-1 h-3 w-3 rounded-full ${index === timeline.length - 1 ? 'bg-primary' : 'bg-border-strong'} after:absolute after:left-1/2 after:top-3 after:h-full after:w-px after:-translate-x-1/2 after:bg-border last:after:hidden`} /><div><p className="m-0 text-sm font-semibold text-text-primary">{event.title}</p><p className="mb-0 mt-0.5 text-xs text-text-muted">{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(event.at))}</p>{event.detail ? <p className="mb-0 mt-1 text-sm text-text-secondary">{event.detail}</p> : null}</div></li>)}</ol><p className="mb-0 mt-4 text-xs text-text-muted">Current appointment status: {appointment.status.replaceAll('_', ' ')}{paymentStatus ? ` · Payment: ${paymentStatus.replaceAll('_', ' ')}` : ''}</p></section>
      {appointment.changeHistory.length ? <section><h3 className="m-0 text-sm font-semibold text-text-primary">Previous appointment times</h3><p className="mb-0 mt-1 text-xs text-text-muted">Earlier scheduled times for this appointment.</p><ol className="mb-0 mt-3 grid gap-2">{[...appointment.changeHistory].reverse().map((change, index) => <li key={`${change.type}-${change.changedAt}-${index}`} className="rounded-lg border border-border bg-page/50 p-3"><p className="m-0 text-sm font-semibold text-text-primary">{formatLocalDate(change.previousLocalDate)}</p><p className="mb-0 mt-1 text-sm text-text-secondary">{change.previousLocalStartTime}–{change.previousLocalEndTime} · {change.type === 'CANCELLED' ? 'Cancelled' : 'Rescheduled'}</p><p className="mb-0 mt-1 text-xs text-text-muted">Changed {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: appointment.timeZone }).format(new Date(change.changedAt))}</p></li>)}</ol></section> : null}
    </div>
  </Card>;
}
