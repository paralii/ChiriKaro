import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge, type BadgeTone } from '@/components/atoms/Badge';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Dialog, DialogAction } from '@/components/atoms/Dialog';
import { Notice } from '@/components/atoms/Notice';
import { EmptyState } from '@/components/molecules/EmptyState';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { clinicalRecordsService, type FollowUp, type TreatmentPlan } from '@/features/patient/services/clinicalRecordsService';
import { getErrorMessage } from '@/shared/lib/http';

type PlanFilter = 'NEEDS_DECISION' | 'ACTIVE' | 'HISTORY';
type FollowUpFilter = 'ALL' | 'UPCOMING' | 'PAST';
const label = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
const planTone = (status: string): BadgeTone => status === 'APPROVED' || status === 'IN_PROGRESS' || status === 'COMPLETED' ? 'approved' : status === 'REJECTED' ? 'rejected' : 'pending';
const followUpTone = (status: string) => status === 'COMPLETED' ? 'approved' as const : status === 'CANCELLED' || status === 'MISSED' ? 'neutral' as const : 'pending' as const;

export default function PatientClinicalRecordsPage() {
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [plans, setPlans] = useState<TreatmentPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [followUpFilter, setFollowUpFilter] = useState<FollowUpFilter>('ALL');
  const [planFilter, setPlanFilter] = useState<PlanFilter>('NEEDS_DECISION');
  const [selectedPlan, setSelectedPlan] = useState<TreatmentPlan | null>(null);
  const [decisionStep, setDecisionStep] = useState<'REVIEW' | 'CONFIRM_APPROVE' | 'CONFIRM_DECLINE'>('REVIEW');
  const [declineNote, setDeclineNote] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try { const [followUpData, planData] = await Promise.all([clinicalRecordsService.followUps(), clinicalRecordsService.treatmentPlans()]); setFollowUps(followUpData); setPlans(planData); }
    catch (e) { setError(getErrorMessage(e, 'Could not load your care plan and follow-ups.')); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const task = setTimeout(() => { void refresh(); }, 0);
    return () => clearTimeout(task);
  }, [refresh]);

  const visibleFollowUps = useMemo(() => followUps.filter((item) => followUpFilter === 'ALL' || (followUpFilter === 'UPCOMING' ? item.timing === 'UPCOMING' || item.timing === 'OVERDUE' : item.timing === 'HISTORICAL')), [followUps, followUpFilter]);
  const visiblePlans = useMemo(() => plans.filter((item) => planFilter === 'NEEDS_DECISION' ? item.status === 'PENDING_APPROVAL' : planFilter === 'ACTIVE' ? ['APPROVED', 'IN_PROGRESS'].includes(item.status) : ['REJECTED', 'COMPLETED'].includes(item.status)), [plans, planFilter]);

  const openPlan = (plan: TreatmentPlan) => { setSelectedPlan(plan); setDecisionStep('REVIEW'); setDeclineNote(''); };
  const closePlan = () => { if (!busy) { setSelectedPlan(null); setDecisionStep('REVIEW'); } };
  const submitDecision = async (decision: 'APPROVED' | 'REJECTED') => {
    if (!selectedPlan) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await clinicalRecordsService.decide(selectedPlan._id, decision, decision === 'REJECTED' ? declineNote.trim() : '');
      setSelectedPlan(null); setMessage(decision === 'APPROVED' ? 'Your agreement has been recorded. Contact your clinic to arrange the next step.' : 'This plan has been marked as declined and saved in your history.');
      await refresh();
    } catch (e) { setError(getErrorMessage(e, 'Could not record your decision.')); }
    finally { setBusy(false); }
  };

  return <div className="grid min-w-0 gap-5">
    <header><p className="m-0 text-xs font-semibold uppercase tracking-[0.12em] text-primary-hover">YOUR CARE</p><h1 className="mb-0 mt-1 text-2xl font-semibold text-text-primary">Follow-ups &amp; treatment plans</h1><p className="mb-0 mt-1 text-sm text-text-muted">Keep track of planned visits and review the care your dentist has recommended.</p></header>
    {error ? <Notice tone="error">{error}</Notice> : null}{message ? <Notice tone="success">{message}</Notice> : null}
    {loading ? <Card className="p-4 text-sm text-text-muted">Loading your care details…</Card> : null}

    <section className="grid gap-3" aria-labelledby="follow-up-heading">
      <SectionHeading title={<span id="follow-up-heading">Follow-ups</span>} description="Visits your dentist has scheduled after a consultation." action={<div className="flex rounded-md border border-border bg-page p-1" role="group" aria-label="Filter follow-ups">{([['ALL', 'All'], ['UPCOMING', 'Scheduled'], ['PAST', 'Past']] as const).map(([key, text]) => <button key={key} type="button" onClick={() => setFollowUpFilter(key)} className={`rounded px-2.5 py-1.5 text-xs font-semibold ${followUpFilter === key ? 'bg-surface-elevated text-text-primary shadow-sm' : 'text-text-muted hover:text-text-primary'}`}>{text}</button>)}</div>} className="rounded-lg border border-border bg-surface-elevated px-4 py-3 shadow-sm sm:px-5" />
      {visibleFollowUps.length ? <div className="grid gap-3 sm:grid-cols-2">{visibleFollowUps.map((followUp) => <article key={followUp._id} className="grid content-start gap-3 rounded-lg border border-border bg-surface-elevated p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="m-0 text-xs font-medium text-text-muted">{followUp.timing === 'UPCOMING' ? 'SCHEDULED FOLLOW-UP' : followUp.timing === 'OVERDUE' ? 'FOLLOW-UP DATE PASSED' : 'PAST FOLLOW-UP'}</p><h3 className="mb-0 mt-1 text-base font-semibold text-text-primary">{followUp.reason || 'Follow-up visit'}</h3></div><Badge tone={followUpTone(followUp.status)}>{label(followUp.status)}</Badge></div>
        <div className="rounded-md bg-page/70 px-3 py-2.5"><p className="m-0 text-sm font-semibold text-text-primary">{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: followUp.timeZone || 'Asia/Kolkata' }).format(new Date(followUp.scheduledAt))}</p><p className="mb-0 mt-0.5 text-xs text-text-muted">{followUp.timeZone || 'India Standard Time'}</p></div>
        {followUp.notes ? <p className="m-0 text-sm leading-relaxed text-text-secondary">{followUp.notes}</p> : null}
      </article>)}</div> : <Card className="p-5"><EmptyState><p>{followUpFilter === 'ALL' ? 'No follow-ups have been added to your care yet.' : followUpFilter === 'UPCOMING' ? 'No scheduled follow-ups right now.' : 'No past follow-ups to show.'}</p></EmptyState></Card>}
    </section>

    <section className="grid gap-3" aria-labelledby="plan-heading">
      <SectionHeading title={<span id="plan-heading">Treatment plans</span>} description="Review your dentist’s recommendations, see what is underway, and revisit past decisions." action={<div className="flex flex-wrap rounded-md border border-border bg-page p-1" role="group" aria-label="Filter treatment plans">{([['NEEDS_DECISION', 'Needs review'], ['ACTIVE', 'In progress'], ['HISTORY', 'History']] as const).map(([key, text]) => <button key={key} type="button" onClick={() => setPlanFilter(key)} className={`rounded px-2.5 py-1.5 text-xs font-semibold ${planFilter === key ? 'bg-surface-elevated text-text-primary shadow-sm' : 'text-text-muted hover:text-text-primary'}`}>{text}</button>)}</div>} className="rounded-lg border border-border bg-surface-elevated px-4 py-3 shadow-sm sm:px-5" />
      {visiblePlans.length ? <div className="grid gap-3 sm:grid-cols-2">{visiblePlans.map((plan) => <article key={plan._id} className="grid content-start gap-3 rounded-lg border border-border bg-surface-elevated p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="m-0 text-xs font-medium text-text-muted">TREATMENT PLAN · VERSION {plan.version}</p><h3 className="mb-0 mt-1 text-base font-semibold text-text-primary">{plan.title}</h3></div><Badge tone={planTone(plan.status)}>{plan.status === 'REJECTED' ? 'Declined' : label(plan.status)}</Badge></div>
        {plan.diagnosis ? <p className="m-0 line-clamp-2 text-sm leading-relaxed text-text-secondary">{plan.diagnosis}</p> : null}
        <div className="grid grid-cols-2 gap-2 text-sm"><div className="rounded-md bg-page/70 p-2.5"><span className="block text-xs text-text-muted">Procedures</span><strong className="mt-0.5 block text-text-primary">{plan.procedures.length}</strong></div><div className="rounded-md bg-page/70 p-2.5"><span className="block text-xs text-text-muted">Estimated total</span><strong className="mt-0.5 block text-text-primary">₹{(plan.estimatedTotal ?? plan.procedures.reduce((total, procedure) => total + (procedure.estimatedCost ?? 0), 0)).toLocaleString('en-IN')}</strong></div></div>
        <Button variant="secondary" size="sm" className="justify-self-start" onClick={() => openPlan(plan)}>{plan.status === 'PENDING_APPROVAL' ? 'plan' : 'plan '}</Button>
      </article>)}</div> : <Card className="p-5"><EmptyState><p>{planFilter === 'NEEDS_DECISION' ? 'You have no treatment plans waiting for your decision.' : planFilter === 'ACTIVE' ? 'No treatment plans are currently in progress.' : 'Completed and declined plans will appear here.'}</p></EmptyState></Card>}
    </section>

    <Dialog open={!!selectedPlan} onClose={closePlan} title={decisionStep === 'CONFIRM_DECLINE' ? 'Confirm declining this plan' : decisionStep === 'CONFIRM_APPROVE' ? 'Confirm your agreement' : selectedPlan?.title ?? 'Treatment plan'} description={decisionStep === 'CONFIRM_DECLINE' ? 'Your dentist will see that you declined this recommendation. You can discuss other options with the clinic.' : decisionStep === 'CONFIRM_APPROVE' ? 'Your agreement will be recorded on this treatment plan.' : `Version ${selectedPlan?.version ?? ''} · ${selectedPlan?.status === 'REJECTED' ? 'Declined' : selectedPlan ? label(selectedPlan.status) : ''}`} closeOnBackdrop={!busy} closeOnEscape={!busy} footer={selectedPlan?.status === 'PENDING_APPROVAL' ? decisionStep === 'REVIEW' ? <><DialogAction variant="secondary" disabled={busy} onClick={closePlan}>Close</DialogAction><DialogAction variant="secondary" disabled={busy} onClick={() => setDecisionStep('CONFIRM_DECLINE')}>I don’t want this plan</DialogAction><DialogAction disabled={busy} onClick={() => setDecisionStep('CONFIRM_APPROVE')}>I agree to proceed</DialogAction></> : <><DialogAction variant="secondary" disabled={busy} onClick={() => setDecisionStep('REVIEW')}>Back to plan</DialogAction><DialogAction disabled={busy} onClick={() => void submitDecision(decisionStep === 'CONFIRM_APPROVE' ? 'APPROVED' : 'REJECTED')}>{busy ? 'Saving…' : decisionStep === 'CONFIRM_APPROVE' ? 'Confirm agreement' : 'Confirm decline'}</DialogAction></> : <DialogAction variant="secondary" disabled={busy} onClick={closePlan}>Close</DialogAction>}>
      {selectedPlan ? <div className="grid gap-4">{decisionStep === 'CONFIRM_DECLINE' ? <><p className="m-0 text-sm leading-relaxed text-text-secondary">Declining keeps this recommendation in your history and does not schedule treatment. You can contact the clinic to discuss alternatives.</p><label className="grid gap-1.5 text-sm font-medium text-text-secondary">Reason (optional)<textarea className="min-h-24 rounded-md border border-border bg-surface-elevated p-3 font-normal" maxLength={500} value={declineNote} onChange={(event) => setDeclineNote(event.target.value)} placeholder="Share anything you would like your dentist to know" /></label></> : decisionStep === 'CONFIRM_APPROVE' ? <p className="m-0 text-sm leading-relaxed text-text-secondary">By confirming, you are recording that you agree with the proposed plan. The clinic can coordinate the treatment schedule with you.</p> : <>
        {selectedPlan.diagnosis ? <div><h3 className="m-0 text-sm font-semibold">Diagnosis</h3><p className="mb-0 mt-1 text-sm leading-relaxed text-text-secondary">{selectedPlan.diagnosis}</p></div> : null}
        <div className="grid gap-2"><h3 className="m-0 text-sm font-semibold">Recommended procedures</h3>{selectedPlan.procedures.map((procedure, index) => <article key={`${selectedPlan._id}-${index}`} className="grid gap-1 rounded-md border border-border bg-page/50 p-3"><strong className="text-sm">{procedure.procedure}</strong><p className="m-0 text-xs leading-relaxed text-text-secondary">Teeth: {procedure.affectedTeeth.join(', ') || 'Not specified'} · Sessions: {procedure.requiredSessions ?? 'To be confirmed'} · Estimate: {procedure.estimatedCost == null ? 'To be confirmed' : `₹${procedure.estimatedCost.toLocaleString('en-IN')}`}</p>{procedure.instructions ? <p className="m-0 text-sm text-text-secondary">{procedure.instructions}</p> : null}</article>)}</div>
        <p className="m-0 rounded-md bg-page/70 p-3 text-sm font-semibold">Estimated total: ₹{(selectedPlan.estimatedTotal ?? selectedPlan.procedures.reduce((total, procedure) => total + (procedure.estimatedCost ?? 0), 0)).toLocaleString('en-IN')}</p>
      </>}</div> : null}
    </Dialog>
  </div>;
}
