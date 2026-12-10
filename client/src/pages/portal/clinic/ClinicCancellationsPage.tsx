import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Dialog, DialogAction } from '@/components/atoms/Dialog';
import { DataTable, CellTitle, tdClass } from '@/components/molecules/DataTable';
import { EmptyState } from '@/components/molecules/EmptyState';
import { ErrorState } from '@/components/molecules/ErrorState';
import { LoadingState } from '@/components/molecules/LoadingState';
import { Notices } from '@/components/molecules/Notices';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { billingService, type ClinicCancellation } from '@/features/billing/services/billingService';
import { useAction } from '@/shared/hooks/useAction';

const money = (minor: number, currency: string) => new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(minor / 100);

export default function ClinicCancellationsPage() {
  const [items, setItems] = useState<ClinicCancellation[]>([]);
  const [selected, setSelected] = useState<{ item: ClinicCancellation; status: 'APPROVED' | 'REJECTED' } | null>(null);
  const [reason, setReason] = useState('');
  const { busy, error, message, run } = useAction();
  const load = useCallback(() => run(async () => setItems(await billingService.clinicCancellations()), { fallback: 'Could not load cancellation requests.' }), [run]);
  useEffect(() => { void load(); }, [load]);
  const decide = () => {
    if (!selected || (selected.status === 'REJECTED' && reason.trim().length < 3)) return;
    const request = selected;
    void (async () => {
      const result = await run(
        () => billingService.reviewClinicCancellation(request.item.appointmentId, request.status, reason.trim() || undefined),
        { success: request.status === 'APPROVED' ? 'Cancellation approved and wallet credit issued.' : 'Cancellation request declined.', fallback: 'Could not record cancellation review.' },
      );
      if (result) { setSelected(null); setReason(''); }
      // A conflict can mean another clinic user already reviewed this request.
      // Refresh either way so stale queue rows do not remain actionable.
      try { setItems(await billingService.clinicCancellations()); } catch { /* Keep the current list if refresh fails. */ }
    })();
  };

  return <>
    <Notices error={error} message={message} />
    <Card className="overflow-hidden">
      <SectionHeading title="Cancellation requests" description="Review requests made within 24 hours of an appointment. Approval cancels the appointment and credits its captured fee to the patient wallet." action={<span className="rounded-full border border-border px-2.5 py-1 text-xs font-semibold">{items.length} PENDING</span>} />
      {error && !items.length ? <ErrorState message={error} onRetry={() => void load()} /> : busy && !items.length ? <LoadingState label="Loading cancellation requests…" /> : !items.length ? <EmptyState>No cancellation requests need review.</EmptyState> : <DataTable headers={['APPOINTMENT','PATIENT','DATE','WALLET CREDIT','REASON','REQUESTED','ACTION']}>
        {items.map((item) => <tr key={item.appointmentId}>
          <td className={tdClass}><CellTitle title={`${item.clinicName} · ${item.doctorName}`} lines={[item.appointmentId.slice(-8)]} /></td>
          <td className={tdClass}><CellTitle title={item.patientId.slice(-8)} lines={[item.patientId]} /></td>
          <td className={tdClass}>{new Date(item.startsAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td>
          <td className={tdClass}>{item.amountMinor ? money(item.amountMinor, item.currency) : 'None'}</td>
          <td className={`${tdClass} max-w-xs whitespace-normal`}>{item.reason}</td>
          <td className={tdClass}>{new Date(item.requestedAt).toLocaleString()}</td>
          <td className={tdClass}><div className="flex gap-2"><Button size="xs" disabled={busy} onClick={() => { setReason(''); setSelected({ item, status: 'APPROVED' }); }}>Approve</Button><Button size="xs" variant="secondary" disabled={busy} onClick={() => { setReason(''); setSelected({ item, status: 'REJECTED' }); }}>Reject</Button></div></td>
        </tr>)}
      </DataTable>}
    </Card>
    <Dialog open={!!selected} onClose={() => { if (!busy) setSelected(null); }} title={selected?.status === 'APPROVED' ? 'Approve cancellation?' : 'Decline cancellation?'} description={selected?.status === 'APPROVED' ? 'This releases the appointment slot and credits the eligible fee to the patient wallet.' : 'The appointment will remain confirmed. Give the patient a reason for the decision.'} variant="warning" closeOnBackdrop={!busy} closeOnEscape={!busy} footer={<><DialogAction variant="secondary" disabled={busy} onClick={() => setSelected(null)}>Go back</DialogAction><DialogAction disabled={busy || (selected?.status === 'REJECTED' && reason.trim().length < 3)} onClick={decide}>{busy ? 'Saving…' : selected?.status === 'APPROVED' ? 'Approve cancellation' : 'Decline request'}</DialogAction></>}>
      {selected?.status === 'REJECTED' ? <label className="grid gap-2 text-sm font-medium text-text-secondary">Reason for declining<textarea maxLength={1000} rows={4} value={reason} onChange={(event) => setReason(event.target.value)} className="rounded-md border border-border-strong bg-surface-elevated px-3 py-2 text-sm text-text-primary" /></label> : null}
    </Dialog>
  </>;
}
