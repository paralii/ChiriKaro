import { Card } from '@/components/atoms/Card';
import { Notice } from '@/components/atoms/Notice';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import type { PatientAppointmentOutcome } from '@/features/patient/services/appointmentService';

const humanize = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

function dateTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(value));
}

export function PatientAppointmentOutcomeCard({ outcome, loading, error, timeZone }: {
  outcome: PatientAppointmentOutcome | null;
  loading: boolean;
  error: string;
  timeZone: string;
}) {
  return <Card className="mt-0 overflow-hidden lg:col-span-2">
    <SectionHeading title="Visit outcome & follow-up" description="Your doctor’s recorded findings and next steps from this visit." />
    <div className="grid gap-5 p-4 sm:p-5">
      {loading ? <p role="status" className="m-0 text-sm text-text-muted">Loading your visit outcome…</p> : null}
      {error ? <Notice tone="warning">{error}</Notice> : null}
      {!loading && !error && !outcome ? <p className="m-0 text-sm text-text-secondary">The completed visit summary is not available yet.</p> : null}
      {outcome ? <>
        {outcome.completedAt ? <p className="m-0 text-xs text-text-muted">Consultation completed {dateTime(outcome.completedAt, timeZone)}</p> : null}
        {outcome.chiefComplaint ? <section><h3 className="m-0 text-sm font-semibold text-text-primary">Reason for visit</h3><p className="mb-0 mt-1 text-sm leading-relaxed text-text-secondary">{outcome.chiefComplaint}</p></section> : null}
        {outcome.symptoms.length ? <section><h3 className="m-0 text-sm font-semibold text-text-primary">Symptoms recorded</h3><p className="mb-0 mt-1 text-sm text-text-secondary">{outcome.symptoms.join(' · ')}</p></section> : null}
        {outcome.examinationFindings ? <section><h3 className="m-0 text-sm font-semibold text-text-primary">Examination findings</h3><p className="mb-0 mt-1 whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{outcome.examinationFindings}</p></section> : null}
        <section><h3 className="m-0 text-sm font-semibold text-text-primary">Diagnosis</h3>{outcome.diagnoses.length ? <ul className="mb-0 mt-2 grid gap-2">{outcome.diagnoses.map((item, index) => <li key={`${item.diagnosis}-${index}`} className="rounded-lg border border-border bg-page/50 p-3"><p className="m-0 text-sm font-semibold text-text-primary">{item.diagnosis}</p><p className="mb-0 mt-1 text-xs text-text-secondary">{item.affectedTeeth.length ? `Affected teeth: ${item.affectedTeeth.join(', ')}` : 'Affected teeth not specified'}{item.severity ? ` · ${item.severity}` : ''}</p>{item.remarks ? <p className="mb-0 mt-1 text-sm text-text-secondary">{item.remarks}</p> : null}</li>)}</ul> : <p className="mb-0 mt-1 text-sm text-text-muted">No diagnosis was recorded.</p>}</section>
        <section><h3 className="m-0 text-sm font-semibold text-text-primary">Treatment recommendations</h3>{outcome.treatmentRecommendations.length ? <ul className="mb-0 mt-2 grid gap-2">{outcome.treatmentRecommendations.map((item, index) => <li key={`${item.procedure}-${index}`} className="rounded-lg border border-border bg-page/50 p-3"><p className="m-0 text-sm font-semibold text-text-primary">{item.procedure}</p><p className="mb-0 mt-1 text-xs text-text-secondary">{item.affectedTeeth.length ? `Affected teeth: ${item.affectedTeeth.join(', ')}` : 'Affected teeth not specified'}{item.numberOfSessions ? ` · ${item.numberOfSessions} session${item.numberOfSessions === 1 ? '' : 's'}` : ''}{item.estimatedCost !== null ? ` · Estimated cost ₹${item.estimatedCost.toLocaleString('en-IN')}` : ''}</p>{item.instructions ? <p className="mb-0 mt-1 whitespace-pre-wrap text-sm text-text-secondary">{item.instructions}</p> : null}</li>)}</ul> : <p className="mb-0 mt-1 text-sm text-text-muted">No treatment recommendations were recorded.</p>}</section>
        <section><h3 className="m-0 text-sm font-semibold text-text-primary">Prescriptions</h3>{outcome.prescriptions.length ? <ul className="mb-0 mt-2 grid gap-2 sm:grid-cols-2">{outcome.prescriptions.map((item, index) => <li key={`${item.medicine}-${index}`} className="rounded-lg border border-border p-3"><p className="m-0 text-sm font-semibold text-text-primary">{item.medicine}</p><p className="mb-0 mt-1 text-xs text-text-secondary">{item.dosage} · {item.frequency} · {item.duration}</p>{item.instructions ? <p className="mb-0 mt-1 text-sm text-text-secondary">{item.instructions}</p> : null}</li>)}</ul> : <p className="mb-0 mt-1 text-sm text-text-muted">No prescription was recorded for this visit.</p>}</section>
        <section><h3 className="m-0 text-sm font-semibold text-text-primary">Follow-up visits</h3>{outcome.followUps.length ? <ul className="mb-0 mt-2 grid gap-2 sm:grid-cols-2">{outcome.followUps.map((item) => <li key={item.id} className="rounded-lg border border-border p-3"><div className="flex flex-wrap items-start justify-between gap-2"><p className="m-0 text-sm font-semibold text-text-primary">{item.reason || 'Follow-up visit'}</p><span className="rounded-full bg-info-soft px-2 py-1 text-[11px] font-semibold text-info">{humanize(item.status)}</span></div><p className="mb-0 mt-1 text-sm text-text-secondary">{dateTime(item.scheduledAt, item.timeZone || timeZone)}</p>{item.notes ? <p className="mb-0 mt-1 whitespace-pre-wrap text-sm text-text-secondary">{item.notes}</p> : null}</li>)}</ul> : <p className="mb-0 mt-1 text-sm text-text-muted">No follow-up visit was scheduled from this consultation.</p>}</section>
        {outcome.treatmentPlans.length ? <section><h3 className="m-0 text-sm font-semibold text-text-primary">Treatment plans</h3><div className="mt-2 grid gap-3">{outcome.treatmentPlans.map((plan) => <article key={plan.id} className="rounded-lg border border-border p-3"><div className="flex flex-wrap items-start justify-between gap-2"><h4 className="m-0 text-sm font-semibold text-text-primary">{plan.title}</h4><span className="rounded-full bg-info-soft px-2 py-1 text-[11px] font-semibold text-info">{humanize(plan.status)}</span></div>{plan.diagnosis ? <p className="mb-0 mt-1 text-sm text-text-secondary">{plan.diagnosis}</p> : null}{plan.procedures.length ? <ul className="mb-0 mt-2 grid gap-2">{plan.procedures.map((procedure, index) => <li key={`${procedure.procedure}-${index}`} className="bg-page/50 p-2 text-sm"><strong>{procedure.procedure}</strong>{procedure.affectedTeeth.length ? ` · Teeth ${procedure.affectedTeeth.join(', ')}` : ''}{procedure.requiredSessions ? ` · ${procedure.requiredSessions} session${procedure.requiredSessions === 1 ? '' : 's'}` : ''}{procedure.instructions ? <p className="mb-0 mt-1 text-xs text-text-secondary">{procedure.instructions}</p> : null}</li>)}</ul> : null}</article>)}</div></section> : null}
      </> : null}
    </div>
  </Card>;
}
