import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Input } from '@/components/atoms/Input';
import { EmptyState } from '@/components/molecules/EmptyState';
import { PageHeading } from '@/components/molecules/PageHeading';
import { ListPagination } from '@/components/molecules/ListPagination';
import { DirectoryListingSkeleton } from '@/features/patient/components/DirectoryListingCard';
import { publicDirectoryService, type PublicDirectoryFilters } from '@/features/patient/services/publicDirectoryService';
import { getErrorMessage } from '@/shared/lib/http';
import type { PublicDirectoryListing, PublicDirectoryPage } from '@/shared/types';

const EMPTY: PublicDirectoryPage = { items: [], page: 1, limit: 12, totalItems: 0, totalPages: 0 };
export default function PatientClinicsPage() {
  const [draft, setDraft] = useState({ q: '', city: '', specialization: '' });
  const [filters, setFilters] = useState<PublicDirectoryFilters>({ page: 1, limit: 12 });
  const [result, setResult] = useState(EMPTY); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [selectedClinic, setSelectedClinic] = useState<string | null>(null);
  useEffect(() => { let active = true;
    void publicDirectoryService.search(filters).then((page) => { if (active) setResult(page); }).catch((reason: unknown) => { if (active) setError(getErrorMessage(reason, 'Could not search clinics.')); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filters]);
  const clinics = new Map<string, PublicDirectoryListing[]>();
  for (const item of result.items) { const key = [item.clinicName, item.address, item.city, item.state].join('|'); clinics.set(key, [...(clinics.get(key) ?? []), item]); }
  const submit = (event: FormEvent) => { event.preventDefault(); setLoading(true); setError(''); setSelectedClinic(null); setFilters({ page: 1, limit: 12, ...(draft.q.trim() ? { q: draft.q.trim() } : {}), ...(draft.city.trim() ? { city: draft.city.trim() } : {}), ...(draft.specialization.trim() ? { specialization: draft.specialization.trim() } : {}) }); };
  const clear = () => { setLoading(true); setError(''); setDraft({ q: '', city: '', specialization: '' }); setFilters({ page: 1, limit: 12 }); setSelectedClinic(null); };
  return <>
    <PageHeading eyebrow="FIND CARE" title="Clinics near you" />
    <Card className="overflow-hidden"><form onSubmit={submit} className="border-b border-border bg-page p-4 sm:p-5">
      <h2 className="m-0 text-sm font-semibold text-text-primary">Search clinics and doctors</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="grid gap-2 text-sm font-medium text-text-secondary">Clinic or doctor<Input value={draft.q} maxLength={100} onChange={(event) => setDraft({ ...draft, q: event.target.value })} placeholder="Name or keyword" /></label>
        <label className="grid gap-2 text-sm font-medium text-text-secondary">City<Input value={draft.city} maxLength={100} onChange={(event) => setDraft({ ...draft, city: event.target.value })} placeholder="City" /></label>
        <label className="grid gap-2 text-sm font-medium text-text-secondary">Specialization<Input value={draft.specialization} maxLength={100} onChange={(event) => setDraft({ ...draft, specialization: event.target.value })} placeholder="Dental specialty" /></label>
      </div><div className="mt-4 flex gap-2"><Button type="submit" disabled={loading}>Search</Button><Button type="button" variant="secondary" onClick={clear} disabled={loading}>Clear</Button></div>
    </form>
    <div className="p-4 sm:p-5"><div className="mb-4 flex justify-between"><h2 className="m-0 text-base font-semibold">Clinics</h2><span className="text-sm text-text-muted">{loading ? 'Loading…' : `${result.totalItems} doctors`}</span></div>
      {error ? <p role="alert" className="rounded-md bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
      {!loading && !error && !result.items.length ? <EmptyState><p>No clinics found. Adjust the search or clear filters.</p></EmptyState> : null}
      <div className="grid gap-3">{loading ? Array.from({ length: 3 }, (_, index) => <DirectoryListingSkeleton key={index} />) : null}
        {!loading && !error ? [...clinics.entries()].map(([key, doctors]) => { const clinic = doctors[0]!; const expanded = selectedClinic === key; return <section key={key} className="rounded-lg border border-border bg-surface-elevated p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="m-0 text-lg font-semibold"><Link to={`/patient/clinics/${encodeURIComponent(clinic.listingId)}`}>{clinic.clinicName}</Link></h3><p className="mb-0 mt-1 text-sm text-text-muted">{[clinic.address, clinic.city, clinic.state, clinic.pincode].filter(Boolean).join(', ') || 'Location details unavailable'}</p>{clinic.phone ? <a className="mt-1 inline-block text-sm" href={`tel:${clinic.phone}`}>{clinic.phone}</a> : null}</div><Button type="button" variant="secondary" size="sm" aria-expanded={expanded} onClick={() => setSelectedClinic(expanded ? null : key)}>{expanded ? 'Hide doctors' : `View ${doctors.length} ${doctors.length === 1 ? 'doctor' : 'doctors'}`}</Button></div>
          {expanded ? <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">{doctors.map((doctor) => <article key={doctor.listingId} className="rounded-md bg-page p-3"><h4 className="m-0 font-semibold"><Link to={`/patient/doctors/${encodeURIComponent(doctor.listingId)}`}>{doctor.professionalTitle ? `${doctor.professionalTitle} ` : ''}{doctor.doctorName}</Link></h4><p className="mb-2 mt-1 text-sm text-text-muted">{doctor.specializations.join(' · ') || 'Dental care'}</p><p className="m-0 text-sm">{new Intl.NumberFormat('en-IN', { style: 'currency', currency: doctor.currency }).format(doctor.consultationFee)}</p><Link className="mt-2 inline-block text-sm font-semibold" to={`/patient/doctors/${encodeURIComponent(doctor.listingId)}`}>View availability →</Link></article>)}</div> : null}
        </section>; }) : null}</div>
      {!error && !loading ? <div className="mt-4"><ListPagination page={result.page} totalPages={result.totalPages} totalItems={result.totalItems} busy={loading} size="sm" onPageChange={(page) => { setLoading(true); setFilters({ ...filters, page }); }} /></div> : null}
    </div></Card>
  </>;
}
