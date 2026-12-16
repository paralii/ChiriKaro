import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Dialog, DialogAction } from '@/components/atoms/Dialog';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { clinicalRecordsService, type PatientHealthRecord } from '@/features/patient/services/clinicalRecordsService';
import { getErrorMessage } from '@/shared/lib/http';
import toast from 'react-hot-toast';

const categories = [{ value: '', label: 'No category' }, { value: 'DENTAL_X_RAYS', label: 'Dental X-rays' }, { value: 'MEDICAL_REPORTS', label: 'Medical Reports' }, { value: 'DENTAL_REPORTS', label: 'Dental Reports' }, { value: 'PRESCRIPTIONS', label: 'Prescriptions' }, { value: 'LAB_REPORTS', label: 'Lab Reports' }, { value: 'PREVIOUS_TREATMENT_RECORDS', label: 'Previous Treatment Records' }, { value: 'OTHER_DOCUMENTS', label: 'Other Documents' }];

export function PatientHealthRecordsSection() {
  const [records, setRecords] = useState<PatientHealthRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState('');
  const [recordToRemove, setRecordToRemove] = useState<PatientHealthRecord | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadCategory, setUploadCategory] = useState('');
  const hasRecords = records.length > 0;

  const load = useCallback(async () => {
    setBusy('load');
    try { setRecords(await clinicalRecordsService.healthRecords()); setLoaded(true); }
    catch (e) { toast.error(getErrorMessage(e, 'Could not load your health records.')); }
    finally { setBusy(''); }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(initialLoad);
  }, [load]);


  const upload = async () => {
    if (!uploadFile) return;
    setBusy('upload');
    try { await clinicalRecordsService.uploadHealthRecord(uploadFile, uploadCategory); setRecords(await clinicalRecordsService.healthRecords()); setLoaded(true); setUploadOpen(false); setUploadFile(null); setUploadCategory(''); toast.success('Health record uploaded.'); }
    catch (e) { toast.error(getErrorMessage(e, 'Could not upload health record.')); }
    finally { setBusy(''); }
  };

  const open = async (record: PatientHealthRecord, download: boolean) => {
    setBusy(record.id);
    try {
      const url = await clinicalRecordsService.openHealthRecord(record, download);
      const link = document.createElement('a'); link.href = url;
      if (download) link.download = record.fileName;
      else { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
      link.click(); window.setTimeout(() => URL.revokeObjectURL(url), download ? 1000 : 60_000);
    } catch (e) { toast.error(getErrorMessage(e, 'Could not open this health record.')); }
    finally { setBusy(''); }
  };

  const remove = async () => {
    if (!recordToRemove || busy) return;
    setBusy(recordToRemove.id);
    try {
      await clinicalRecordsService.removeHealthRecord(recordToRemove.id);
      setRecords((current) => current.filter((record) => record.id !== recordToRemove.id));
      toast.success(`${recordToRemove.fileName} removed from your health records.`);
      setRecordToRemove(null);
    } catch (e) { toast.error(getErrorMessage(e, 'Could not remove this health record.')); }
    finally { setBusy(''); }
  };

  return <Card className="mt-0 min-w-0 overflow-hidden shadow-sm">
    <SectionHeading title="Health records" description="Keep your dental reports, prescriptions and other care documents together." />
    <div className="grid gap-4 p-4 sm:p-5">
      {busy === 'load' && !loaded ? <div className="rounded-lg border border-dashed border-border p-4 text-sm text-text-muted">Loading your health records…</div> : null}
      {loaded && !hasRecords && busy !== 'load' ? <div className="grid justify-items-center rounded-xl border border-dashed border-border bg-page/50 px-5 py-8 text-center sm:py-10"><span aria-hidden="true" className="mb-3 grid size-12 place-items-center rounded-full bg-primary-soft text-primary-hover"><svg viewBox="0 0 24 24" fill="none" className="size-6"><path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M14 4v4h4M8.5 13h7M8.5 16h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg></span><h3 className="m-0 text-sm font-semibold text-text-primary">No documents at the moment</h3><p className="mb-4 mt-1 max-w-md text-sm text-text-muted">Add a dental report, prescription, or other care document to keep everything together for future visits.</p><Button type="button" disabled={!!busy} onClick={() => setUploadOpen(true)}>Add document</Button><p className="mb-0 mt-3 text-xs text-text-muted">PDF or image · Up to 10 MB</p></div> : null}
      {hasRecords ? <><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="m-0 text-sm font-semibold text-text-primary">Your documents <span className="ml-1 rounded-full bg-page px-2 py-0.5 text-xs font-medium text-text-muted">{records.length}</span></h3><p className="mb-0 mt-1 text-xs text-text-muted">Only the dentist assigned to your active consultation can access these records.</p></div><Button type="button" size="sm" variant="secondary" disabled={!!busy} onClick={() => setUploadOpen(true)}>{busy === 'upload' ? 'Uploading…' : 'Add another document'}</Button></div><div className="divide-y divide-border overflow-hidden rounded-lg border border-border">{records.map((record) => <article key={record.id} className="flex min-w-0 flex-col gap-3 bg-surface-elevated p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4"><div className="flex min-w-0 items-center gap-3"><span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-hover"><svg viewBox="0 0 24 24" fill="none" className="size-5"><path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M14 4v4h4M8.5 13h7M8.5 16h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg></span><div className="min-w-0"><strong className="block truncate text-sm text-text-primary">{record.fileName}</strong><p className="mb-0 mt-1 text-xs text-text-muted">{categories.find((item) => item.value === record.category)?.label ?? 'Uncategorized'} · {new Date(record.uploadedAt).toLocaleDateString('en-IN')} · {(record.fileSize / (1024 * 1024)).toFixed(2)} MB</p></div></div><div className="flex shrink-0 flex-wrap gap-2"><Button size="sm" variant="secondary" disabled={!!busy} onClick={() => void open(record, false)}>Preview</Button><Button size="sm" variant="secondary" disabled={!!busy} onClick={() => void open(record, true)}>Download</Button><Button size="sm" variant="ghost" className="text-danger hover:bg-danger-soft" disabled={!!busy} onClick={() => setRecordToRemove(record)}>Remove</Button></div></article>)}</div></> : null}
    </div>
    <Dialog open={!!recordToRemove} onClose={() => { if (!busy) setRecordToRemove(null); }} title="Remove this health record?" description="This removes the file from your profile and it will no longer be available to your dentist during consultations." variant="warning" closeOnBackdrop={!busy} closeOnEscape={!busy} footer={<><DialogAction variant="secondary" disabled={!!busy} onClick={() => setRecordToRemove(null)}>Keep document</DialogAction><DialogAction disabled={!!busy} onClick={() => void remove()}>{busy ? 'Removing…' : 'Remove document'}</DialogAction></>}>
      <p className="m-0 text-sm text-text-secondary">{recordToRemove?.fileName} will be permanently removed from your health records.</p>
    </Dialog>
    <Dialog open={uploadOpen} onClose={() => { if (busy !== 'upload') { setUploadOpen(false); setUploadFile(null); } }} title="Add a health record" description="Choose a document type and select the file you want to keep with your health records." closeOnBackdrop={busy !== 'upload'} closeOnEscape={busy !== 'upload'} footer={<><DialogAction variant="secondary" disabled={busy === 'upload'} onClick={() => { setUploadOpen(false); setUploadFile(null); }}>Cancel</DialogAction><DialogAction disabled={!uploadFile || busy === 'upload'} onClick={() => void upload()}>{busy === 'upload' ? 'Uploading…' : 'Upload document'}</DialogAction></>}>
      <div className="grid gap-4"><label className="grid gap-1.5 text-sm font-medium text-text-secondary">Document type<select className="min-h-10 rounded-md border border-border bg-surface-elevated px-3 text-text-primary" value={uploadCategory} onChange={(event) => setUploadCategory(event.target.value)}>{categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label className="grid gap-1.5 text-sm font-medium text-text-secondary">Document file<input className="min-h-10 rounded-md border border-border bg-surface-elevated px-2 py-1.5 text-sm" type="file" accept="application/pdf,image/jpeg,image/png" disabled={busy === 'upload'} onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)} /><span className="text-xs font-normal text-text-muted">PDF or image · Up to 10 MB</span></label>{uploadFile ? <p className="m-0 truncate rounded-md bg-page px-3 py-2 text-xs text-text-secondary">Selected: {uploadFile.name}</p> : null}</div>
    </Dialog>
  </Card>;
}
