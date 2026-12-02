import { useEffect, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Notice } from '@/components/atoms/Notice';
import { consultationService, type ConsultationPatientHealthRecord } from '@/features/doctor/consultation/consultationService';
import { getErrorMessage } from '@/shared/lib/http';

const categoryLabel = (category: string | null) => category?.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()) ?? 'Uncategorized';

export function ConsultationPatientHealthRecords({ consultationId, patientAvailable, consultationActive }: { consultationId: string; patientAvailable: boolean; consultationActive: boolean }) {
  const [records, setRecords] = useState<ConsultationPatientHealthRecord[]>([]);
  const [loadedConsultationId, setLoadedConsultationId] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!patientAvailable || !consultationActive) return () => { active = false; };
    void consultationService.patientHealthRecords(consultationId).then((items) => { if (active) setRecords(items); }).catch((e: unknown) => { if (active) setError(getErrorMessage(e, 'Could not load the patient’s health records.')); }).finally(() => { if (active) setLoadedConsultationId(consultationId); });
    return () => { active = false; };
  }, [consultationId, patientAvailable, consultationActive]);

  const open = async (record: ConsultationPatientHealthRecord, download: boolean) => {
    setBusy(record.id); setError('');
    try {
      const blob = await consultationService.patientHealthRecord(consultationId, record.id, download);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url;
      if (download) link.download = record.fileName;
      else { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
      link.click(); window.setTimeout(() => window.URL.revokeObjectURL(url), download ? 1000 : 60_000);
    } catch (e) { setError(getErrorMessage(e, 'Could not open this patient health record.')); }
    finally { setBusy(''); }
  };

  return <section className="grid gap-3 rounded-lg border border-border bg-page/50 p-3 sm:p-4" aria-labelledby="patient-health-records-heading">
    <div><h3 id="patient-health-records-heading" className="m-0 text-sm font-semibold text-text-primary">Patient health records</h3><p className="mb-0 mt-1 text-xs leading-relaxed text-text-muted">Records uploaded to the patient’s profile are available here for this consultation.</p></div>
    {error ? <Notice tone="error">{error}</Notice> : null}
    {!patientAvailable ? <p className="m-0 text-sm text-text-muted">Guest consultations do not have a linked patient profile.</p> : !consultationActive ? <p className="m-0 text-sm text-text-muted">Patient health records are available to the assigned dentist while the consultation is active.</p> : loadedConsultationId !== consultationId ? <p className="m-0 text-sm text-text-muted">Loading health records…</p> : records.length ? <div className="grid gap-2 sm:grid-cols-2">{records.map((record) => <article key={record.id} className="grid gap-2 rounded-md border border-border bg-surface-elevated p-3"><div className="min-w-0"><strong className="block truncate text-sm text-text-primary">{record.fileName}</strong><p className="mb-0 mt-1 text-xs text-text-muted">{categoryLabel(record.category)} · {new Date(record.uploadedAt).toLocaleDateString('en-IN')} · {(record.fileSize / (1024 * 1024)).toFixed(2)} MB</p></div><div className="flex gap-2"><Button size="xs" variant="secondary" disabled={!!busy} onClick={() => void open(record, false)}>Preview</Button><Button size="xs" variant="secondary" disabled={!!busy} onClick={() => void open(record, true)}>Download</Button></div></article>)}</div> : <p className="m-0 rounded-md border border-dashed border-border p-3 text-sm text-text-muted">The patient has not uploaded any health records.</p>}
  </section>;
}
