import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Notice } from '@/components/atoms/Notice';
import { EmptyState } from '@/components/molecules/EmptyState';
import { appointmentService, type PatientPrescription } from '@/features/patient/services/appointmentService';
import { getErrorMessage } from '@/shared/lib/http';

function dateLabel(value: string) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(value));
}

export default function PatientPrescriptionsPage() {
  const [items, setItems] = useState<PatientPrescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [clinicFilter, setClinicFilter] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [medicineSearch, setMedicineSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const clinics = useMemo(() => [...new Set(items.map((item) => item.clinicName))].sort(), [items]);
  const doctors = useMemo(() => [...new Set(items.map((item) => item.doctorName))].sort(), [items]);
  const visibleItems = useMemo(() => items.filter((item) => {
    const matchesDate = (!dateFrom || item.visitDate >= dateFrom)
      && (!dateTo || item.visitDate <= dateTo);
    const searchable = [item.chiefComplaint, ...item.diagnoses, ...item.prescriptions.flatMap((prescription) => [prescription.medicine, prescription.dosage, prescription.frequency, prescription.duration, prescription.instructions])].join(' ').toLocaleLowerCase();
    return matchesDate && (!clinicFilter || item.clinicName === clinicFilter) && (!doctorFilter || item.doctorName === doctorFilter) && (!medicineSearch.trim() || searchable.includes(medicineSearch.trim().toLocaleLowerCase()));
  }).sort((a, b) => sortOrder === 'newest' ? b.visitDate.localeCompare(a.visitDate) : a.visitDate.localeCompare(b.visitDate)), [items, dateFrom, dateTo, clinicFilter, doctorFilter, medicineSearch, sortOrder]);

  const download = async (consultationId: string) => {
    setDownloading(consultationId);
    setError('');
    try {
      const pdf = await appointmentService.downloadPrescriptionPdf(consultationId);
      const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `prescription-${consultationId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (reason) { setError(getErrorMessage(reason, 'Could not download this prescription.')); }
    finally { setDownloading(null); }
  };

  useEffect(() => {
    let active = true;
    void appointmentService.listPrescriptions()
      .then((result) => { if (active) setItems(result); })
      .catch((reason: unknown) => { if (active) setError(getErrorMessage(reason, 'Could not load your prescriptions.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <div className="min-w-0 space-y-4 overflow-x-clip sm:space-y-5">
    <header className="rounded-xl border border-border bg-surface-elevated p-4 shadow-sm sm:px-5 sm:py-4"><p className="m-0 text-xs font-semibold tracking-[0.12em] text-secondary">YOUR CARE RECORDS</p><h1 className="mb-0 mt-1 text-xl font-semibold tracking-tight text-text-primary sm:text-2xl">Prescriptions</h1><p className="mb-0 mt-1 text-sm text-text-secondary">Medication instructions from your completed dental visits.</p></header>
    {error ? <Notice tone="error">{error}</Notice> : null}
    {loading ? <div aria-busy="true" className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, index) => <Card key={index} className="mt-0 animate-pulse p-4"><div className="h-5 w-3/5 rounded bg-page" /><div className="mt-3 h-4 w-4/5 rounded bg-page" /><div className="mt-6 h-20 rounded bg-page" /></Card>)}</div> : null}
    {!loading && !error && items.length === 0 ? <Card className="mt-0"><EmptyState><p className="m-0 font-semibold text-text-secondary">No prescriptions yet</p><p className="mb-0 mt-1">Prescriptions from completed consultations will appear here.</p></EmptyState></Card> : null}
    {!loading && items.length > 0 ? <>
      <section aria-label="Prescription list controls" className="grid gap-3 rounded-lg border border-border bg-page/50 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="m-0 text-sm font-semibold text-text-primary">Find a prescription</p><label className="flex items-center gap-2 text-xs font-medium text-text-secondary" htmlFor="prescription-sort">Sort by<select id="prescription-sort" value={sortOrder} onChange={(event) => setSortOrder(event.target.value as 'newest' | 'oldest')} className="min-h-9 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm text-text-primary"><option value="newest">Newest visit</option><option value="oldest">Oldest visit</option></select></label></div>
        <input aria-label="Search medicines and visit details" type="search" value={medicineSearch} onChange={(event) => setMedicineSearch(event.target.value)} placeholder="Search medicine, dosage, diagnosis…" className="h-10 w-full rounded-md border border-border-strong bg-surface-elevated px-3 text-sm" />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1 text-xs font-medium text-text-secondary">From<input aria-label="Filter prescriptions from date" type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} className="min-h-9 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-text-secondary">To<input aria-label="Filter prescriptions to date" type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} className="min-h-9 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-text-secondary">Clinic<select aria-label="Filter prescriptions by clinic" value={clinicFilter} onChange={(event) => setClinicFilter(event.target.value)} className="min-h-9 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm"><option value="">All clinics</option>{clinics.map((clinic) => <option key={clinic} value={clinic}>{clinic}</option>)}</select></label>
          <label className="grid gap-1 text-xs font-medium text-text-secondary">Doctor<select aria-label="Filter prescriptions by doctor" value={doctorFilter} onChange={(event) => setDoctorFilter(event.target.value)} className="min-h-9 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm"><option value="">All doctors</option>{doctors.map((doctor) => <option key={doctor} value={doctor}>{doctor}</option>)}</select></label>
        </div>
        {(medicineSearch || dateFrom || dateTo || clinicFilter || doctorFilter) ? <button type="button" className="justify-self-start text-sm font-semibold text-primary-hover hover:underline" onClick={() => { setMedicineSearch(''); setDateFrom(''); setDateTo(''); setClinicFilter(''); setDoctorFilter(''); }}>Clear filters</button> : null}
      </section>
      <div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="m-0 text-lg font-semibold text-text-primary">Prescription history</h2><p className="mb-0 mt-1 text-sm text-text-muted">Showing {visibleItems.length} of {items.length} visit {items.length === 1 ? 'record' : 'records'}</p></div></div>
      {visibleItems.length === 0 ? <Card className="mt-0"><EmptyState><p className="m-0">No prescriptions match these filters.</p></EmptyState></Card> : null}
      <div className="grid gap-3">
        {visibleItems.map((item) => <article key={item.consultationId} className="min-w-0 overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-sm">
          <div className="grid min-w-0 gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5">
            <div className="flex min-w-0 items-start gap-3">
              <div className="grid size-12 shrink-0 content-center rounded-lg bg-primary-soft text-center text-primary-hover"><span className="text-[10px] font-semibold uppercase">{new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(new Date(`${item.visitDate}T12:00:00`))}</span><span className="text-lg font-bold leading-tight">{new Intl.DateTimeFormat('en-IN', { day: 'numeric' }).format(new Date(`${item.visitDate}T12:00:00`))}</span></div>
              <div className="min-w-0"><h3 className="m-0 break-word text-sm font-semibold text-text-primary">Dr. {item.doctorName}</h3><p className="mb-0 mt-0.5 break-word text-sm text-text-secondary">{item.clinicName}</p><p className="mb-0 mt-1 text-xs text-text-muted">{dateLabel(`${item.visitDate}T12:00:00`)}{item.visitStartTime ? ` · ${item.visitStartTime}${item.visitEndTime ? `–${item.visitEndTime}` : ''}` : ''}</p></div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">{item.appointmentId ? <Link to={`/patient/appointments/${encodeURIComponent(item.appointmentId)}`}><Button type="button" variant="secondary" size="sm">Appointment details</Button></Link> : null}<Button type="button" size="sm" disabled={downloading === item.consultationId} onClick={() => void download(item.consultationId)}>{downloading === item.consultationId ? 'Preparing PDF…' : 'Download PDF'}</Button></div>
          </div>
          <div className="grid gap-3 border-t border-border bg-page/40 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:px-5">
            <div className="min-w-0"><p className="m-0 text-xs font-semibold text-text-primary">{item.prescriptions.length} {item.prescriptions.length === 1 ? 'medicine' : 'medicines'} · recorded {dateLabel(item.prescribedAt)}</p><p className="mb-0 mt-1 break-word text-xs text-text-secondary">{item.prescriptions.map((prescription) => prescription.medicine).join(' · ')}</p></div>
            <div className="min-w-0">{item.chiefComplaint ? <p className="m-0 break-word text-xs text-text-secondary"><span className="font-semibold text-text-primary">Visit reason:</span> {item.chiefComplaint}</p> : null}{item.diagnoses.length ? <p className="mb-0 mt-1 break-word text-xs text-text-secondary"><span className="font-semibold text-text-primary">Diagnosis:</span> {item.diagnoses.join(' · ')}</p> : null}</div>
          </div>
          <details className="border-t border-border"><summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-primary-hover hover:bg-page/50 sm:px-5">Medicine instructions</summary><div className="grid gap-2 px-4 pb-4 sm:px-5">{item.prescriptions.map((prescription, index) => <div key={`${item.consultationId}-${index}`} className="rounded-lg border border-border bg-surface p-3"><h4 className="m-0 break-word text-sm font-semibold text-text-primary">{prescription.medicine}</h4><div className="mt-2 grid gap-x-3 gap-y-1 text-xs text-text-secondary sm:grid-cols-3"><p className="m-0"><span className="text-text-muted">Dose </span>{prescription.dosage || '—'}</p><p className="m-0"><span className="text-text-muted">Frequency </span>{prescription.frequency || '—'}</p><p className="m-0"><span className="text-text-muted">Duration </span>{prescription.duration || '—'}</p></div>{prescription.instructions ? <p className="mb-0 mt-2 border-t border-border pt-2 text-xs leading-relaxed text-text-secondary"><span className="font-semibold">Instructions: </span>{prescription.instructions}</p> : null}</div>)}</div></details>
        </article>)}
      </div>
    </> : null}
  </div>;
}
