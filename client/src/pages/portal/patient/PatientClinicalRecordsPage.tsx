import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge, type BadgeTone } from '@/components/atoms/Badge';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Skeleton } from '@/components/atoms/Skeleton';
import { Dialog, DialogAction } from '@/components/atoms/Dialog';
import { Notice } from '@/components/atoms/Notice';
import { EmptyState } from '@/components/molecules/EmptyState';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { clinicalRecordsService, type FollowUp, type TreatmentPlan } from '@/features/patient/services/clinicalRecordsService';
import { getErrorMessage } from '@/shared/lib/http';

type PlanFilter = 'NEEDS_DECISION' | 'ACTIVE' | 'HISTORY';
type FollowUpFilter = 'ALL' | 'UPCOMING' | 'PAST';
type SortOrder = 'NEWEST' | 'OLDEST';
const label = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
const planTone = (status: string): BadgeTone => status === 'APPROVED' || status === 'IN_PROGRESS' || status === 'COMPLETED' ? 'approved' : status === 'REJECTED' ? 'rejected' : 'pending';
const followUpTone = (status: string) => status === 'COMPLETED' ? 'approved' as const : status === 'CANCELLED' || status === 'MISSED' ? 'neutral' as const : 'pending' as const;

export default function PatientClinicalRecordsPage() {
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [plans, setPlans] = useState<TreatmentPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [followUpFilter, setFollowUpFilter] = useState<FollowUpFilter>('ALL');
  const [followUpSearch, setFollowUpSearch] = useState('');
  const [followUpFrom, setFollowUpFrom] = useState('');
  const [followUpTo, setFollowUpTo] = useState('');
  const [followUpSort, setFollowUpSort] = useState<SortOrder>('NEWEST');
  const [planFilter, setPlanFilter] = useState<PlanFilter>('NEEDS_DECISION');
  const [planSearch, setPlanSearch] = useState('');
  const [planFrom, setPlanFrom] = useState('');
  const [planTo, setPlanTo] = useState('');
  const [planSort, setPlanSort] = useState<SortOrder>('NEWEST');
  const [planClinicFilter, setPlanClinicFilter] = useState('');
  const [planDoctorFilter, setPlanDoctorFilter] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<TreatmentPlan | null>(null);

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

  const followUpCounts = useMemo(() => ({ all: followUps.length, scheduled: followUps.filter((item) => item.timing === 'UPCOMING').length, overdue: followUps.filter((item) => item.timing === 'OVERDUE').length, past: followUps.filter((item) => item.timing === 'HISTORICAL').length }), [followUps]);
  const visibleFollowUps = useMemo(() => followUps.filter((item) => {
    const date = item.scheduledAt.slice(0, 10);
    const search = `${item.reason} ${item.notes} ${item.status}`.toLocaleLowerCase();
    const matchesTab = followUpFilter === 'ALL' || (followUpFilter === 'UPCOMING' ? item.timing === 'UPCOMING' || item.timing === 'OVERDUE' : item.timing === 'HISTORICAL');
    return matchesTab && (!followUpSearch.trim() || search.includes(followUpSearch.trim().toLocaleLowerCase())) && (!followUpFrom || date >= followUpFrom) && (!followUpTo || date <= followUpTo);
  }).sort((a, b) => followUpSort === 'NEWEST' ? b.scheduledAt.localeCompare(a.scheduledAt) : a.scheduledAt.localeCompare(b.scheduledAt)), [followUps, followUpFilter, followUpSearch, followUpFrom, followUpTo, followUpSort]);
  const planClinics = useMemo(() => [...new Set(plans.map((item) => item.clinicName).filter((name): name is string => !!name))].sort(), [plans]);
  const planDoctors = useMemo(() => [...new Set(plans.map((item) => item.doctorName).filter((name): name is string => !!name))].sort(), [plans]);
  const planCounts = useMemo(() => ({ review: plans.filter((item) => item.status === 'PENDING_APPROVAL').length, active: plans.filter((item) => ['APPROVED', 'IN_PROGRESS'].includes(item.status)).length, history: plans.filter((item) => ['REJECTED', 'COMPLETED'].includes(item.status)).length }), [plans]);
  const visiblePlans = useMemo(() => plans.filter((item) => {
    const statusMatch = planFilter === 'NEEDS_DECISION' ? item.status === 'PENDING_APPROVAL' : planFilter === 'ACTIVE' ? ['APPROVED', 'IN_PROGRESS'].includes(item.status) : ['REJECTED', 'COMPLETED'].includes(item.status);
    const date = item.visitDate ?? '';
    const search = `${item.title} ${item.diagnosis} ${item.clinicName ?? ''} ${item.doctorName ?? ''} ${item.procedures.map((procedure) => procedure.procedure).join(' ')}`.toLocaleLowerCase();
    return statusMatch && (!planSearch.trim() || search.includes(planSearch.trim().toLocaleLowerCase())) && (!planFrom || date >= planFrom) && (!planTo || date <= planTo) && (!planClinicFilter || item.clinicName === planClinicFilter) && (!planDoctorFilter || item.doctorName === planDoctorFilter);
  }).sort((a, b) => planSort === 'NEWEST' ? (b.visitDate ?? '').localeCompare(a.visitDate ?? '') : (a.visitDate ?? '').localeCompare(b.visitDate ?? '')), [plans, planFilter, planSearch, planFrom, planTo, planClinicFilter, planDoctorFilter, planSort]);

  const openPlan = (plan: TreatmentPlan) => setSelectedPlan(plan);
  const closePlan = () => setSelectedPlan(null);

  return <div className="min-w-0 space-y-4 overflow-x-clip sm:space-y-5">
    <header className="rounded-xl border border-border bg-surface-elevated p-4 shadow-sm sm:px-5 sm:py-4"><p className="m-0 text-xs font-semibold tracking-[0.12em] text-secondary">YOUR CARE RECORDS</p><h1 className="mb-0 mt-1 text-xl font-semibold tracking-tight text-text-primary sm:text-2xl">Follow-ups &amp; treatment plans</h1><p className="mb-0 mt-1 text-sm text-text-secondary">Planned visits and care recommendations from your dentist.</p></header>
    {error ? <Notice tone="error">{error}</Notice> : null}
    {loading ? <div role="status" aria-label="Loading care details" aria-busy="true" className="grid gap-5"><span className="sr-only">Loading your care details…</span>{Array.from({ length: 2 }, (_, section) => <section key={section} className="grid gap-3"><div className="rounded-lg border border-border bg-surface-elevated p-4"><Skeleton className="h-5 w-1/3" /><Skeleton className="mt-2 h-3 w-3/5" /></div><div className="grid gap-3 sm:grid-cols-2">{Array.from({ length: 2 }, (_, index) => <Card key={index} className="grid gap-3 p-4"><div className="flex items-start justify-between"><Skeleton className="h-4 w-2/5" /><Skeleton className="h-6 w-20 rounded-full" /></div><Skeleton className="h-12 w-full" /><Skeleton className="h-4 w-3/5" /></Card>)}</div></section>)}</div> : null}

    <section className="grid gap-3" aria-labelledby="follow-up-heading">
      <SectionHeading title={<span id="follow-up-heading">Follow-ups</span>} description="Visits your dentist has scheduled after a consultation." className="rounded-lg border border-border bg-surface-elevated px-4 py-3 shadow-sm sm:px-5" />
      <div className="grid gap-3 rounded-lg border border-border bg-page/50 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><nav className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Follow-up status filter">{([['ALL', 'All', followUpCounts.all], ['UPCOMING', 'Upcoming', followUpCounts.scheduled + followUpCounts.overdue], ['PAST', 'Past', followUpCounts.past]] as const).map(([key, text, count]) => <button key={key} type="button" aria-pressed={followUpFilter === key} onClick={() => setFollowUpFilter(key)} className={`min-h-10 shrink-0 rounded-md border px-3 text-sm font-semibold ${followUpFilter === key ? 'border-primary bg-primary-soft text-primary-hover' : 'border-border bg-surface text-text-secondary hover:bg-page'}`}>{text}<span className="ml-2 text-xs text-text-muted">{count}</span></button>)}</nav><label className="flex items-center gap-2 text-xs font-medium text-text-secondary">Sort<select aria-label="Sort follow-ups" value={followUpSort} onChange={(event) => setFollowUpSort(event.target.value as SortOrder)} className="min-h-9 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm"><option value="NEWEST">Newest</option><option value="OLDEST">Oldest</option></select></label></div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]"><input aria-label="Search follow-ups" type="search" value={followUpSearch} onChange={(event) => setFollowUpSearch(event.target.value)} placeholder="Search follow-ups…" className="h-10 min-w-0 rounded-md border border-border-strong bg-surface-elevated px-3 text-sm" /><input type="date" aria-label="Follow-ups from date" value={followUpFrom} max={followUpTo || undefined} onChange={(event) => setFollowUpFrom(event.target.value)} className="h-10 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm" /><input type="date" aria-label="Follow-ups to date" value={followUpTo} min={followUpFrom || undefined} onChange={(event) => setFollowUpTo(event.target.value)} className="h-10 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm" /></div>
        {(followUpSearch || followUpFrom || followUpTo) ? <button type="button" className="justify-self-start text-sm font-semibold text-primary-hover hover:underline" onClick={() => { setFollowUpSearch(''); setFollowUpFrom(''); setFollowUpTo(''); }}>Clear</button> : null}
      </div>
      {visibleFollowUps.length ? <div className="overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-sm"><p className="m-0 border-b border-border px-4 py-2 text-xs text-text-muted">{visibleFollowUps.length} follow-ups</p><div className="divide-y divide-border">{visibleFollowUps.map((followUp) => <article key={followUp._id} className="grid gap-2 px-4 py-3 transition-colors hover:bg-page/50 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="m-0 text-xs font-medium text-text-muted">{followUp.timing === 'UPCOMING' ? 'SCHEDULED FOLLOW-UP' : followUp.timing === 'OVERDUE' ? 'FOLLOW-UP DATE PASSED' : 'PAST FOLLOW-UP'}</p><h3 className="mb-0 mt-1 text-base font-semibold text-text-primary">{followUp.reason || 'Follow-up visit'}</h3></div><Badge tone={followUpTone(followUp.status)}>{label(followUp.status)}</Badge></div>
        <div className="rounded-md bg-page/70 px-3 py-2.5"><p className="m-0 text-sm font-semibold text-text-primary">{new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: followUp.timeZone || 'Asia/Kolkata' }).format(new Date(followUp.scheduledAt))}</p><p className="mb-0 mt-0.5 text-xs text-text-muted">{new Intl.DateTimeFormat('en-IN', { timeStyle: 'short', timeZone: followUp.timeZone || 'Asia/Kolkata' }).format(new Date(followUp.scheduledAt))} · {followUp.timeZone || 'Asia/Kolkata'}</p></div>
        {followUp.notes ? <p className="m-0 text-sm leading-relaxed text-text-secondary">{followUp.notes}</p> : null}
      </article>)}</div></div> : <Card className="p-5"><EmptyState><p>{followUpFilter === 'ALL' ? 'No follow-ups match your filters.' : followUpFilter === 'UPCOMING' ? 'No scheduled follow-ups match your filters.' : 'No past follow-ups match your filters.'}</p></EmptyState></Card>}
    </section>

    <section className="grid gap-3" aria-labelledby="plan-heading">
      <SectionHeading title={<span id="plan-heading">Treatment plans</span>} description="Review your dentist’s recommendations and revisit past decisions." className="rounded-lg border border-border bg-surface-elevated px-4 py-3 shadow-sm sm:px-5" />
      <div className="grid gap-3 rounded-lg border border-border bg-page/50 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><nav className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Treatment plan status filter">{([['NEEDS_DECISION', 'Needs review', planCounts.review], ['ACTIVE', 'In progress', planCounts.active], ['HISTORY', 'History', planCounts.history]] as const).map(([key, text, count]) => <button key={key} type="button" aria-pressed={planFilter === key} onClick={() => setPlanFilter(key)} className={`min-h-10 shrink-0 rounded-md border px-3 text-sm font-semibold ${planFilter === key ? 'border-primary bg-primary-soft text-primary-hover' : 'border-border bg-surface text-text-secondary hover:bg-page'}`}>{text}<span className="ml-2 text-xs text-text-muted">{count}</span></button>)}</nav><label className="flex items-center gap-2 text-xs font-medium text-text-secondary">Sort<select aria-label="Sort treatment plans" value={planSort} onChange={(event) => setPlanSort(event.target.value as SortOrder)} className="min-h-9 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm"><option value="NEWEST">Newest</option><option value="OLDEST">Oldest</option></select></label></div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]"><input aria-label="Search treatment plans" type="search" value={planSearch} onChange={(event) => setPlanSearch(event.target.value)} placeholder="Search treatment plans…" className="h-10 min-w-0 rounded-md border border-border-strong bg-surface-elevated px-3 text-sm" /><input type="date" aria-label="Treatment plans from date" value={planFrom} max={planTo || undefined} onChange={(event) => setPlanFrom(event.target.value)} className="h-10 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm" /><input type="date" aria-label="Treatment plans to date" value={planTo} min={planFrom || undefined} onChange={(event) => setPlanTo(event.target.value)} className="h-10 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm" /></div>
        <div className="flex flex-wrap items-center gap-4"><label className="flex items-center gap-2 text-xs font-medium text-text-secondary">Clinic<select aria-label="Filter treatment plans by clinic" value={planClinicFilter} onChange={(event) => setPlanClinicFilter(event.target.value)} className="min-h-9 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm"><option value="">All clinics</option>{planClinics.map((clinic) => <option key={clinic} value={clinic}>{clinic}</option>)}</select></label><label className="flex items-center gap-2 text-xs font-medium text-text-secondary">Doctor<select aria-label="Filter treatment plans by doctor" value={planDoctorFilter} onChange={(event) => setPlanDoctorFilter(event.target.value)} className="min-h-9 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm"><option value="">All doctors</option>{planDoctors.map((doctor) => <option key={doctor} value={doctor}>{doctor}</option>)}</select></label>{(planSearch || planFrom || planTo || planClinicFilter || planDoctorFilter) ? <button type="button" className="text-sm font-semibold text-primary-hover hover:underline" onClick={() => { setPlanSearch(''); setPlanFrom(''); setPlanTo(''); setPlanClinicFilter(''); setPlanDoctorFilter(''); }}>Clear filters</button> : null}</div>
      </div>
      {visiblePlans.length ? <div className="overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-sm"><p className="m-0 border-b border-border px-4 py-2 text-xs text-text-muted">{visiblePlans.length} treatment {visiblePlans.length === 1 ? 'plan' : 'plans'}</p><div className="divide-y divide-border">{visiblePlans.map((plan) => <article key={plan._id} className="grid gap-3 px-4 py-4 transition-colors hover:bg-page/50 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="m-0 break-word text-sm font-semibold text-text-primary">{plan.title}</h3><Badge tone={planTone(plan.status)}>{plan.status === 'REJECTED' ? 'Declined' : label(plan.status)}</Badge></div><p className="mb-0 mt-1 text-xs text-text-muted">Version {plan.version}{plan.visitDate ? ` · Visit ${new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${plan.visitDate}T00:00:00Z`))}` : ''}{plan.doctorName ? ` · Dr. ${plan.doctorName}` : ''}{plan.clinicName ? ` · ${plan.clinicName}` : ''}</p>{plan.diagnosis ? <p className="mb-0 mt-2 line-clamp-2 text-sm leading-relaxed text-text-secondary">{plan.diagnosis}</p> : null}<p className="mb-0 mt-2 text-xs text-text-secondary">{plan.procedures.map((procedure) => procedure.procedure).join(' · ') || 'No procedures listed'} · {plan.procedures.reduce((total, procedure) => total + (procedure.requiredSessions ?? 0), 0) || '—'} estimated sessions · ₹{(plan.estimatedTotal ?? plan.procedures.reduce((total, procedure) => total + (procedure.estimatedCost ?? 0), 0)).toLocaleString('en-IN')}</p></div>
        <Button variant="secondary" size="sm" className="justify-self-start sm:justify-self-end" onClick={() => openPlan(plan)}>View plan</Button>
      </article>)}</div></div> : <Card className="p-5"><EmptyState><p>{planFilter === 'NEEDS_DECISION' ? 'No treatment plans needing review match your filters.' : planFilter === 'ACTIVE' ? 'No plans in progress match your filters.' : 'No plans in your history match your filters.'}</p></EmptyState></Card>}
    </section>

    <Dialog open={!!selectedPlan} onClose={closePlan} title={selectedPlan?.title ?? 'Treatment plan'} description={`Version ${selectedPlan?.version ?? ''} · ${selectedPlan?.status === 'REJECTED' ? 'Declined' : selectedPlan ? label(selectedPlan.status) : ''}`} footer={<DialogAction variant="secondary" onClick={closePlan}>Close</DialogAction>}>
      {selectedPlan ? <div className="grid gap-4">
        {selectedPlan.diagnosis ? <div><h3 className="m-0 text-sm font-semibold">Diagnosis</h3><p className="mb-0 mt-1 text-sm leading-relaxed text-text-secondary">{selectedPlan.diagnosis}</p></div> : null}
        <div className="grid gap-2"><h3 className="m-0 text-sm font-semibold">Recommended procedures</h3>{selectedPlan.procedures.map((procedure, index) => <article key={`${selectedPlan._id}-${index}`} className="grid gap-1 rounded-md border border-border bg-page/50 p-3"><strong className="text-sm">{procedure.procedure}</strong><p className="m-0 text-xs leading-relaxed text-text-secondary">Teeth: {procedure.affectedTeeth.join(', ') || 'Not specified'} · Sessions: {procedure.requiredSessions ?? 'To be confirmed'} · Estimate: {procedure.estimatedCost == null ? 'To be confirmed' : `₹${procedure.estimatedCost.toLocaleString('en-IN')}`}</p>{procedure.instructions ? <p className="m-0 text-sm text-text-secondary">{procedure.instructions}</p> : null}</article>)}</div>
        <p className="m-0 rounded-md bg-page/70 p-3 text-sm font-semibold">Estimated total: ₹{(selectedPlan.estimatedTotal ?? selectedPlan.procedures.reduce((total, procedure) => total + (procedure.estimatedCost ?? 0), 0)).toLocaleString('en-IN')}</p>
      </div> : null}
    </Dialog>
  </div>;
}
