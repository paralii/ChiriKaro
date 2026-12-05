import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/atoms/Badge';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Select } from '@/components/atoms/Select';
import { DataTable, CellTitle, tdClass } from '@/components/molecules/DataTable';
import { EmptyState } from '@/components/molecules/EmptyState';
import { ListPagination } from '@/components/molecules/ListPagination';
import { Notices } from '@/components/molecules/Notices';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { LoadingState } from '@/components/molecules/LoadingState';
import { ErrorState } from '@/components/molecules/ErrorState';
import { billingService, type Refund } from '@/features/billing/services/billingService';
import { useAction } from '@/shared/hooks/useAction';

const money = (minor: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(minor / 100);

export default function AdminRefundsPage() {
  const [items, setItems] = useState<Refund[]>([]);
  const [statusDraft, setStatusDraft] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const { busy, error, run } = useAction();
  const load = useCallback(() => run(async () => {
    const result = await billingService.refunds({ page, limit: 20, status });
    setItems(result.items); setTotalItems(result.meta.totalItems); setTotalPages(result.meta.totalPages);
  }, { fallback: 'Could not load refunds.' }), [page, run, status]);
  useEffect(() => { void load(); }, [load]);

  return <>
    <Notices error={error} />
    <Card className="overflow-hidden">
      <SectionHeading title="Refund oversight" description="Monitor refund requests across clinics, including review status, amount, destination, and processing outcome. Clinic admins review and issue refunds." action={<Badge>{totalItems} RECORDS</Badge>} />
      <div className="flex flex-wrap items-end gap-3 bg-page px-4 py-4 sm:mx-4 sm:mt-4 sm:rounded-lg sm:px-4">
        <label className="grid min-w-56 gap-2 text-sm font-medium text-text-secondary">Status<Select value={statusDraft} onChange={(e) => setStatusDraft(e.target.value)}><option value="">All statuses</option>{['PENDING_REVIEW','APPROVED','PROCESSING','SUCCEEDED','FAILED','REJECTED'].map((x) => <option key={x}>{x}</option>)}</Select></label>
        <Button size="sm" disabled={busy} onClick={() => { setStatus(statusDraft); setPage(1); }}>Apply filter</Button>
        <Button size="sm" variant="ghost" disabled={busy || !status} onClick={() => { setStatusDraft(''); setStatus(''); setPage(1); }}>Reset</Button>
      </div>
      {error ? <ErrorState message={error} onRetry={() => void load()} /> : busy && !items.length ? <LoadingState label="Loading refunds…" /> : !items.length ? <EmptyState>No refunds match this filter.</EmptyState> : <DataTable headers={['REFUND','PATIENT','PAYMENT / APPOINTMENT','AMOUNT','DESTINATION','STATUS','REQUESTED','REASON']}>
        {items.map((refund) => <tr key={refund.refundId}>
          <td className={tdClass}><CellTitle title={refund.refundId.slice(-8)} /></td>
          <td className={tdClass}><CellTitle title={refund.patientId.slice(-8)} lines={[refund.patientId]} /></td>
          <td className={tdClass}><CellTitle title={refund.paymentId.slice(-8)} lines={[`Appointment ${refund.appointmentId.slice(-8)}`]} /></td>
          <td className={tdClass}>{money(refund.amountMinor)}</td>
          <td className={tdClass}>{refund.destination === 'PATIENT_WALLET' ? 'Patient wallet' : 'Original method'}</td>
          <td className={tdClass}><Badge>{refund.status}</Badge></td>
          <td className={tdClass}>{new Date(refund.requestedAt).toLocaleString()}</td>
          <td className={`${tdClass} max-w-xs whitespace-normal`}>{refund.reason}</td>
        </tr>)}
      </DataTable>}
      <ListPagination page={page} totalPages={totalPages} totalItems={totalItems} busy={busy} onPageChange={setPage} />
    </Card>
  </>;
}
