import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Dialog, DialogAction } from '@/components/atoms/Dialog';
import { Notice } from '@/components/atoms/Notice';
import { EmptyState } from '@/components/molecules/EmptyState';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { clinicalRecordsService, type PatientHealthRecord } from '@/features/patient/services/clinicalRecordsService';
import { getErrorMessage } from '@/shared/lib/http';

const categories = [{ value: '', label: 'No category' }, { value: 'DENTAL_X_RAYS', label: 'Dental X-rays' }, { value: 'MEDICAL_REPORTS', label: 'Medical Reports' }, { value: 'DENTAL_REPORTS', label: 'Dental Reports' }, { value: 'PRESCRIPTIONS', label: 'Prescriptions' }, { value: 'LAB_REPORTS', label: 'Lab Reports' }, { value: 'PREVIOUS_TREATMENT_RECORDS', label: 'Previous Treatment Records' }, { value: 'OTHER_DOCUMENTS', label: 'Other Documents' }];

export function PatientHealthRecordsSection() {
  const [records, setRecords] = useState<PatientHealthRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [category, setCategory] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [recordToRemove, setRecordToRemove] = useState<PatientHealthRecord | null>(null);

  const load = useCallback(async () => {
    setBusy('load'); setError('');
    try { setRecords(await clinicalRecordsService.healthRecords()); setLoaded(true); }
    catch (e) { setError(getErrorMessage(e, 'Could not load your health records.')); }
    finally { setBusy(''); }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(initialLoad);
  }, [load]);


  const upload = async (file?: File) => {
    if (!file) return;
    setBusy('upload'); setError(''); setMessage('');
    try { await clinicalRecordsService.uploadHealthRecord(file, category); setMessage('Health record uploaded.'); setRecords(await clinicalRecordsService.healthRecords()); setLoaded(true); }
    catch (e) { setError(getErrorMessage(e, 'Could not upload health record.')); }
    finally { setBusy(''); }
  };

  const open = async (record: PatientHealthRecord, download: boolean) => {
    setBusy(record.id); setError('');
    try {
      const url = await clinicalRecordsService.openHealthRecord(record, download);
      const link = document.createElement('a'); link.href = url;
      if (download) link.download = record.fileName;
      else { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
      link.click(); window.setTimeout(() => URL.revokeObjectURL(url), download ? 1000 : 60_000);
    } catch (e) { setError(getErrorMessage(e, 'Could not open this health record.')); }
    finally { setBusy(''); }
  };

  const remove = async () => {
    if (!recordToRemove || busy) return;
    setBusy(recordToRemove.id); setError(''); setMessage('');
    try {
      await clinicalRecordsService.removeHealthRecord(recordToRemove.id);
      setRecords((current) => current.filter((record) => record.id !== recordToRemove.id));
      setMessage(`${recordToRemove.fileName} removed from your health records.`);
      setRecordToRemove(null);
    } catch (e) { setError(getErrorMessage(e, 'Could not remove this health record.')); }
    finally { setBusy(''); }
  };

  return <Card className="mt-0 min-w-0 overflow-hidden shadow-sm">
    <SectionHeading title="Health records" description="Keep your dental reports, prescriptions and other care documents together." action={<Button size="sm" variant="secondary" disabled={busy === 'load'} onClick={() => void load()}>{busy === 'load' ? 'Loading…' : 'Refresh records'}</Button>} />
    <div className="grid gap-4 p-4 sm:p-5">
      {error ? <Notice tone="error">{error}</Notice> : null}{message ? <Notice tone="success">{message}</Notice> : null}
      <div className="grid gap-3 rounded-lg border border-border bg-page/60 p-3 sm:grid-cols-[minmax(10rem,1fr)_minmax(14rem,2fr)_auto] sm:items-end">
        <label className="grid gap-1 text-sm font-medium text-text-secondary">Document type<select className="min-h-10 rounded-md border border-border bg-surface-elevated px-3" value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-medium text-text-secondary">Add a PDF or image <span className="font-normal text-text-muted">Up to 10 MB</span><input className="min-h-10 rounded-md border border-border bg-surface-elevated px-2 py-1.5 text-sm" type="file" accept="application/pdf,image/jpeg,image/png" disabled={!!busy} onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ''; }} /></label>
        <p className="m-0 text-xs leading-relaxed text-text-muted sm:max-w-48">During an active consultation, these records are available only to the dentist assigned to your care.</p>
      </div>
      {busy === 'load' && !loaded ? <div className="rounded-lg border border-dashed border-border p-4 text-sm text-text-muted">Loading your health records…</div> : records.length ? <div className="grid gap-3 sm:grid-cols-2">{records.map((record) => <article key={record.id} className="grid gap-3 rounded-lg border border-border bg-surface-elevated p-3 sm:p-4"><div className="min-w-0"><strong className="block truncate text-sm text-text-primary">{record.fileName}</strong><p className="mb-0 mt-1 text-xs text-text-muted">{categories.find((item) => item.value === record.category)?.label ?? 'Uncategorized'} · {new Date(record.uploadedAt).toLocaleDateString('en-IN')} · {(record.fileSize / (1024 * 1024)).toFixed(2)} MB</p></div><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" disabled={!!busy} onClick={() => void open(record, false)}>Preview</Button><Button size="sm" disabled={!!busy} onClick={() => void open(record, true)}>Download</Button><Button size="sm" variant="secondary" className="border-danger/25 text-danger hover:border-danger/50 hover:bg-danger-soft" disabled={!!busy} onClick={() => setRecordToRemove(record)}>Remove</Button></div></article>)}</div> : <EmptyState><p>No health records saved yet. Add reports or prescriptions when you’re ready.</p></EmptyState>}
    </div>
    <Dialog open={!!recordToRemove} onClose={() => { if (!busy) setRecordToRemove(null); }} title="Remove this health record?" description="This removes the file from your profile and it will no longer be available to your dentist during consultations." variant="warning" closeOnBackdrop={!busy} closeOnEscape={!busy} footer={<><DialogAction variant="secondary" disabled={!!busy} onClick={() => setRecordToRemove(null)}>Keep document</DialogAction><DialogAction disabled={!!busy} onClick={() => void remove()}>{busy ? 'Removing…' : 'Remove document'}</DialogAction></>}>
      <p className="m-0 text-sm text-text-secondary">{recordToRemove?.fileName} will be permanently removed from your health records.</p>
    </Dialog>
  </Card>;
}
