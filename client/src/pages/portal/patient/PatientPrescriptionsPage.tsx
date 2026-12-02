import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Notice } from '@/components/atoms/Notice';
import { EmptyState } from '@/components/molecules/EmptyState';
import { PageHeading } from '@/components/molecules/PageHeading';
import { SectionHeading } from '@/components/molecules/SectionHeading';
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

  return <div className="grid gap-4">
    <div><PageHeading eyebrow="YOUR CARE RECORDS" title="Prescriptions" /><p className="-mt-4 mb-1 text-sm text-text-muted">Medication instructions from your completed dental visits. Open the linked appointment for its full booking details.</p></div>
    {error ? <Notice tone="error">{error}</Notice> : null}
    {loading ? <div aria-busy="true" className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, index) => <Card key={index} className="mt-0 animate-pulse p-4"><div className="h-5 w-3/5 rounded bg-page" /><div className="mt-3 h-4 w-4/5 rounded bg-page" /><div className="mt-6 h-20 rounded bg-page" /></Card>)}</div> : null}
    {!loading && !error && items.length === 0 ? <Card className="mt-0"><EmptyState><p className="m-0 font-semibold text-text-secondary">No prescriptions yet</p><p className="mb-0 mt-1">Prescriptions from completed consultations will appear here.</p></EmptyState></Card> : null}
    {!loading && items.length > 0 ? <>
      <div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="m-0 text-lg font-semibold text-text-primary">Your prescriptions</h2><p className="mb-0 mt-1 text-sm text-text-muted">{items.length} {items.length === 1 ? 'visit record' : 'visit records'}</p></div></div>
      <div className="grid items-stretch gap-4 lg:grid-cols-2">
        {items.map((item) => <article key={item.consultationId} className="flex min-w-0 flex-col rounded-xl border border-border bg-surface-elevated p-4 shadow-sm sm:p-5">
          <div className="flex items-start gap-3">
            <div className="grid size-[3.75rem] shrink-0 content-center rounded-xl border border-primary/10 bg-primary-soft text-center text-primary-hover"><span className="text-[11px] font-semibold uppercase tracking-wide">{new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(new Date(`${item.visitDate}T12:00:00`))}</span><span className="text-2xl font-bold leading-tight">{new Intl.DateTimeFormat('en-IN', { day: 'numeric' }).format(new Date(`${item.visitDate}T12:00:00`))}</span></div>
            <div className="min-w-0 flex-1"><p className="m-0 text-xs font-medium text-text-muted">Visit on {dateLabel(`${item.visitDate}T12:00:00`)}</p><h2 className="mb-0 mt-1 break-words text-base font-semibold text-text-primary">Dr. {item.doctorName}</h2><p className="mb-0 mt-0.5 break-words text-sm text-text-secondary">{item.clinicName}</p>{item.visitStartTime ? <p className="mb-0 mt-1 text-xs text-text-muted">{item.visitStartTime}{item.visitEndTime ? `–${item.visitEndTime}` : ''} · clinic local time</p> : null}</div>
          </div>

          <div className="mt-4 grid gap-3 rounded-lg bg-page/70 p-3">
            {item.chiefComplaint ? <div><p className="m-0 text-xs font-semibold uppercase tracking-wide text-text-muted">Visit reason</p><p className="mb-0 mt-1 text-sm text-text-primary">{item.chiefComplaint}</p></div> : null}
            {item.diagnoses.length ? <div><p className="m-0 text-xs font-semibold uppercase tracking-wide text-text-muted">Diagnosis</p><p className="mb-0 mt-1 text-sm text-text-primary">{item.diagnoses.join(' · ')}</p></div> : null}
            <p className="m-0 text-xs text-text-muted">Prescription recorded {dateLabel(item.prescribedAt)}</p>
          </div>

          <div className="mt-4"><div className="mb-2 flex items-center justify-between gap-2"><h3 className="m-0 text-sm font-semibold text-text-primary">Medicines</h3><span className="text-xs text-text-muted">{item.prescriptions.length}</span></div>
            <div className="grid gap-2">{item.prescriptions.map((prescription, index) => <div key={`${item.consultationId}-${index}`} className="rounded-lg border border-border p-3"><h4 className="m-0 break-words text-sm font-semibold text-text-primary">{prescription.medicine}</h4><div className="mt-2 grid gap-x-3 gap-y-1 text-xs text-text-secondary sm:grid-cols-3"><p className="m-0"><span className="text-text-muted">Dose </span>{prescription.dosage || '—'}</p><p className="m-0"><span className="text-text-muted">Frequency </span>{prescription.frequency || '—'}</p><p className="m-0"><span className="text-text-muted">Duration </span>{prescription.duration || '—'}</p></div>{prescription.instructions ? <p className="mb-0 mt-2 border-t border-border pt-2 text-xs leading-relaxed text-text-secondary"><span className="font-semibold">Instructions: </span>{prescription.instructions}</p> : null}</div>)}</div>
          </div>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 mt-4"><span className="text-xs text-text-muted">Clinical record · read only</span><div className="flex flex-wrap gap-2">{item.appointmentId ? <Link to={`/patient/appointments/${encodeURIComponent(item.appointmentId)}`}><Button type="button" variant="secondary" size="sm">View appointment</Button></Link> : null}<Button type="button" size="sm" disabled={downloading === item.consultationId} onClick={() => void download(item.consultationId)}>{downloading === item.consultationId ? 'Preparing PDF…' : 'Download PDF'}</Button></div></div>
        </article>)}
      </div>
    </> : null}
  </div>;
}
