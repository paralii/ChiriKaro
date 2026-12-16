import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/atoms/Badge';
import { Button } from '@/components/atoms/Button';
import { AuthenticatedAvatar } from '@/components/atoms/AuthenticatedAvatar';
import { Card } from '@/components/atoms/Card';
import { Input } from '@/components/atoms/Input';
import { EmptyState } from '@/components/molecules/EmptyState';
import { ListPagination } from '@/components/molecules/ListPagination';
import { publicDirectoryService, type PublicDirectoryFilters } from '@/features/patient/services/publicDirectoryService';
import { getErrorMessage } from '@/shared/lib/http';
import type { PublicDirectoryListing, PublicDirectoryPage } from '@/shared/types';

const EMPTY: PublicDirectoryPage = { items: [], page: 1, limit: 50, totalItems: 0, totalPages: 0 };
type SearchDraft = { q: string; city: string; specialization: string };
type FilterKey = keyof SearchDraft;
type SortMode = 'fee-low' | 'fee-high' | 'clinic-name' | 'doctor-name';
const FILTER_LABELS: Record<FilterKey, string> = { q: 'Dentist or clinic', city: 'City', specialization: 'Specialty' };

const formatFee = (listing: PublicDirectoryListing) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: listing.currency, maximumFractionDigits: 0,
}).format(listing.consultationFee);

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'D';
}

function DoctorCardSkeleton() {
  return <div aria-hidden="true" className="animate-pulse rounded-xl border border-border bg-surface-elevated p-4 shadow-sm sm:p-5">
    <div className="flex gap-3"><div className="size-12 rounded-full bg-page" /><div className="flex-1"><div className="h-4 w-2/5 rounded bg-page" /><div className="mt-2 h-4 w-3/5 rounded bg-page" /></div><div className="h-12 w-24 rounded-lg bg-page" /></div>
    <div className="mt-4 h-5 w-4/5 rounded bg-page" /><div className="mt-5 border-t border-border pt-4"><div className="h-4 w-3/5 rounded bg-page" /><div className="mt-4 h-10 rounded bg-page" /></div>
  </div>;
}

export default function PatientClinicsPage() {
  const [draft, setDraft] = useState<SearchDraft>({ q: '', city: '', specialization: '' });
  const [filters, setFilters] = useState<PublicDirectoryFilters>({ page: 1, limit: 50 });
  const [result, setResult] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sort, setSort] = useState<SortMode>('fee-low');

  useEffect(() => {
    let active = true;
    void publicDirectoryService.search(filters)
      .then((page) => { if (active) setResult(page); })
      .catch((reason: unknown) => { if (active) setError(getErrorMessage(reason, 'Could not search dentists.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filters]);

  const activeFilters = (Object.keys(FILTER_LABELS) as FilterKey[]).filter((key) => Boolean(filters[key]));
  const hasDraft = Object.values(draft).some((value) => value.trim());
  const groupedListings = Object.values(result.items.reduce<Record<string, { clinic: PublicDirectoryListing; doctors: PublicDirectoryListing[] }>>((groups, listing) => {
    const key = listing.clinicName.trim().toLocaleLowerCase();
    const group = groups[key] ??= { clinic: listing, doctors: [] };
    group.doctors.push(listing);
    return groups;
  }, {}));
  const sortedGroups = groupedListings.map((group) => ({
    ...group,
    doctors: [...group.doctors].sort((a, b) => {
      if (sort === 'fee-low') return a.consultationFee - b.consultationFee;
      if (sort === 'fee-high') return b.consultationFee - a.consultationFee;
      if (sort === 'doctor-name') return a.doctorName.localeCompare(b.doctorName);
      return a.consultationFee - b.consultationFee;
    }),
  })).sort((a, b) => {
    if (sort === 'clinic-name') return a.clinic.clinicName.localeCompare(b.clinic.clinicName);
    if (sort === 'doctor-name') return a.doctors[0]!.doctorName.localeCompare(b.doctors[0]!.doctorName);
    return a.doctors[0]!.consultationFee - b.doctors[0]!.consultationFee;
  });

  const search = (event: FormEvent) => {
    event.preventDefault();
    setLoading(true); setError('');
    setFilters({ page: 1, limit: 50, ...(draft.q.trim() ? { q: draft.q.trim() } : {}), ...(draft.city.trim() ? { city: draft.city.trim() } : {}), ...(draft.specialization.trim() ? { specialization: draft.specialization.trim() } : {}) });
  };

  const clearFilters = () => {
    setLoading(true); setError(''); setDraft({ q: '', city: '', specialization: '' }); setFilters({ page: 1, limit: 50 });
  };

  const removeFilter = (key: FilterKey) => {
    const next = { ...filters, page: 1 };
    delete next[key];
    setDraft((current) => ({ ...current, [key]: '' }));
    setFilters(next); setLoading(true); setError('');
  };

  const retry = () => { setLoading(true); setError(''); setFilters((current) => ({ ...current })); };

  return <>
    <Card className="mt-0 overflow-hidden shadow-sm">
      <form onSubmit={search} className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-[minmax(16rem,1.6fr)_minmax(11rem,1fr)_minmax(11rem,1fr)_auto] xl:items-end">
        <label className="grid gap-1.5 text-sm font-semibold text-text-primary">Search dentist or clinic
          <div className="relative"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-text-muted"><circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth="1.8" /><path d="m15.5 15.5 4.2 4.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg><Input type="search" className="h-12 pl-10" value={draft.q} maxLength={100} onChange={(event) => setDraft({ ...draft, q: event.target.value })} placeholder="Enter a dentist or clinic name" /></div>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold text-text-primary">City<Input value={draft.city} maxLength={100} onChange={(event) => setDraft({ ...draft, city: event.target.value })} placeholder="Enter a city" /></label>
        <label className="grid gap-1.5 text-sm font-semibold text-text-primary">Specialty<Input value={draft.specialization} maxLength={100} onChange={(event) => setDraft({ ...draft, specialization: event.target.value })} placeholder="e.g. Orthodontics" /></label>
        <div className="flex items-center gap-3 sm:col-span-2 xl:col-span-1"><Button type="submit" disabled={loading} className="min-w-32 flex-1 xl:flex-none">{loading ? 'Searching…' : 'Find dentists'}</Button><button type="button" disabled={!hasDraft && activeFilters.length === 0} onClick={clearFilters} className="min-h-10 shrink-0 rounded-sm px-2 text-sm font-semibold text-primary-hover underline-offset-4 hover:underline disabled:cursor-default disabled:text-text-muted disabled:no-underline">Clear</button></div>
      </form>
    </Card>

    <section aria-labelledby="dentist-results-title" className="mt-5 min-w-0">
        {activeFilters.length ? <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Active filters">
          <span className="text-xs font-semibold text-text-muted">Applied:</span>
          {activeFilters.map((key) => <button key={key} type="button" onClick={() => removeFilter(key)} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 text-xs font-medium text-text-secondary hover:border-primary/40 hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-focus">{FILTER_LABELS[key]}: {filters[key]} <span aria-hidden="true">×</span><span className="sr-only">Remove {FILTER_LABELS[key]} filter</span></button>)}
          <button type="button" onClick={clearFilters} className="ml-auto min-h-8 rounded-sm px-2 text-xs font-semibold text-primary-hover underline-offset-4 hover:underline">Clear all</button>
        </div> : null}

        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div><h2 id="dentist-results-title" className="m-0 text-lg font-semibold text-text-primary">Clinics and dentists</h2><p className="mb-0 mt-1 text-sm text-text-muted">{loading ? 'Finding dentists…' : `${result.totalItems} ${result.totalItems === 1 ? 'dentist' : 'dentists'} across ${groupedListings.length} ${groupedListings.length === 1 ? 'clinic' : 'clinics'} on this page`}</p></div>
          <label className="ml-auto grid gap-1 text-right text-xs font-medium text-text-muted">Sort results
            <select value={sort} onChange={(event) => setSort(event.target.value as SortMode)} className="min-h-10 rounded-md border border-border bg-surface-elevated px-3 text-sm font-medium text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              <option value="fee-low">Lowest fee first</option><option value="fee-high">Highest fee first</option><option value="clinic-name">Clinic name A–Z</option><option value="doctor-name">Dentist name A–Z</option>
            </select>
          </label>
        </div>
        <p className="mb-3 text-xs text-text-muted">Clinic counts and sorting reflect the results on this page.</p>

        {error ? <div role="alert" className="mb-4 flex flex-col items-start gap-3 rounded-xl border border-danger/20 bg-danger-soft p-4 sm:flex-row sm:items-center sm:justify-between"><p className="m-0 text-sm text-danger">{error}</p><Button type="button" size="sm" variant="secondary" onClick={retry}>Try again</Button></div> : null}
        {loading ? <div aria-busy="true" className="grid items-stretch gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, index) => <DoctorCardSkeleton key={index} />)}</div> : null}
        {!loading && !error && !result.items.length ? <Card className="mt-0 overflow-hidden"><EmptyState><div className="mx-auto max-w-md"><span aria-hidden="true" className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-primary-soft text-xl text-primary-hover">⌕</span><h3 className="m-0 text-base font-semibold text-text-primary">No dentists match these filters</h3><p className="mb-4 mt-2">Try a different city or specialty, or clear your filters to browse all available dentists.</p><Button type="button" variant="secondary" onClick={clearFilters}>Clear filters</Button></div></EmptyState></Card> : null}

        {!loading && !error && result.items.length ? <div className="grid items-start gap-4">
          {sortedGroups.map(({ clinic, doctors }) => <article key={clinic.clinicName.toLocaleLowerCase()} className="min-w-0 rounded-xl border border-border bg-surface-elevated p-4 shadow-sm sm:p-5">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
              <div className="min-w-0"><p className="m-0 text-[11px] font-semibold uppercase tracking-wide text-text-muted">Clinic</p><h3 className="mt-1 mb-0 wrap-break-word text-lg font-semibold text-text-primary"><Link to={`/patient/clinics/${encodeURIComponent(clinic.listingId)}`} className="text-inherit underline-offset-4 hover:text-primary-hover hover:underline">{clinic.clinicName}</Link></h3><p className="mb-0 mt-1 text-sm text-text-muted">{[clinic.address, clinic.city, clinic.state, clinic.pincode].filter(Boolean).join(', ') || 'Location details unavailable'}</p>
                <p className="mb-0 mt-1 text-xs text-text-muted">{doctors.length} bookable {doctors.length === 1 ? 'dentist' : 'dentists'} in these results</p></div>
              <div className="flex shrink-0 flex-wrap gap-2"><Link to={`/patient/clinics/${encodeURIComponent(clinic.listingId)}`} className="inline-flex min-h-9 items-center rounded-md border border-border-strong px-3 text-xs font-semibold text-primary-hover hover:bg-primary-soft">View clinic<span className="sr-only"> details for {clinic.clinicName}</span></Link><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([clinic.address, clinic.city, clinic.state, clinic.pincode].filter(Boolean).join(', ') || clinic.clinicName)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center rounded-md border border-border-strong px-3 text-xs font-semibold text-primary-hover hover:bg-primary-soft">Open map<span className="sr-only"> for {clinic.clinicName}</span></a></div>
            </header>
            <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {doctors.map((doctor) => <article key={doctor.listingId} className="flex min-w-0 flex-col rounded-lg border border-border bg-page/40 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <AuthenticatedAvatar avatar={doctor.doctorAvatar} alt={`${doctor.doctorName} profile`} className="size-12 shrink-0 rounded-full border border-primary/10 object-cover" fallback={<span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full border border-primary/10 bg-primary-soft text-sm font-semibold text-primary-hover">{initials(doctor.doctorName)}</span>} />
                <div className="min-w-0"><p className="m-0 text-xs font-medium text-text-muted">{doctor.professionalTitle || 'Dentist'}</p><h3 className="mt-0.5 mb-0 wrap-break-word text-base font-semibold leading-snug text-text-primary"><Link to={`/patient/doctors/${encodeURIComponent(doctor.listingId)}`} className="rounded-sm text-inherit hover:text-primary-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{doctor.doctorName}</Link></h3></div>
              </div>
              <div className="shrink-0 rounded-lg bg-primary-soft px-3 py-2 text-right"><span className="block text-[11px] text-text-muted">Consultation</span><strong className="text-sm font-semibold text-text-primary">{formatFee(doctor)}</strong></div>
            </div>

            <div className="mt-4 min-h-7">
              {doctor.specializations.length ? <div className="flex flex-wrap gap-1.5" aria-label="Specialties">{doctor.specializations.slice(0, 3).map((specialty) => <Badge key={specialty} tone="pill">{specialty}</Badge>)}{doctor.specializations.length > 3 ? <Badge tone="neutral">+{doctor.specializations.length - 3}</Badge> : null}</div> : <span className="text-xs text-text-muted">Specialty details available on profile</span>}
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4"><Link to={`/patient/doctors/${encodeURIComponent(doctor.listingId)}`} className="rounded-sm text-sm font-semibold text-primary-hover underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">View dentist profile</Link><Link to={`/patient/doctors/${encodeURIComponent(doctor.listingId)}`}><Button type="button" size="sm">View availability</Button></Link></div>
          </article>)}
            </div>
          </article>)}
        </div> : null}

        {!error && !loading ? <div className="mt-4 overflow-hidden rounded-xl border border-border bg-surface-elevated"><ListPagination page={result.page} totalPages={result.totalPages} totalItems={result.totalItems} busy={loading} size="sm" onPageChange={(page) => { setLoading(true); setFilters({ ...filters, page }); }} /></div> : null}
      </section>
  </>;
}
