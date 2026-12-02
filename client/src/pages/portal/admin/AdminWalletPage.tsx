import { useState } from 'react';
import { Badge } from '@/components/atoms/Badge';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Input } from '@/components/atoms/Input';
import { Select } from '@/components/atoms/Select';
import { DataTable, CellTitle, tdClass } from '@/components/molecules/DataTable';
import { EmptyState } from '@/components/molecules/EmptyState';
import { Notices } from '@/components/molecules/Notices';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { LoadingState } from '@/components/molecules/LoadingState';
import { ErrorState } from '@/components/molecules/ErrorState';
import { billingService, type WalletBalance, type WalletLedgerEntry } from '@/features/billing/services/billingService';
import { useAction } from '@/shared/hooks/useAction';

const money = (minor: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(minor / 100);

export default function AdminWalletPage() {
  const [ownerId, setOwnerId] = useState('');
  const [ownerType, setOwnerType] = useState<'PATIENT' | 'CLINIC'>('PATIENT');
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [entries, setEntries] = useState<WalletLedgerEntry[]>([]);
  const { busy, error, message, run } = useAction();
  const inspect = (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^[a-f\d]{24}$/i.test(ownerId.trim())) return;
    void run(async () => { const result = await billingService.wallet(ownerId.trim(), ownerType); setBalance(result.balance); setEntries(result.entries); }, { fallback: 'Could not load wallet.' });
  };
  return <>
    <Notices error={error} message={message} />
    <Card className="overflow-hidden">
      <SectionHeading title="Wallet oversight" description="Read-only wallet balances and recent ledger entries." />
      <form onSubmit={inspect} className="grid gap-3 bg-page p-4 sm:m-4 sm:rounded-lg md:grid-cols-[minmax(0,1fr)_200px_auto]">
        <label className="grid gap-2 text-sm font-medium text-text-secondary">Owner ID<Input value={ownerId} onChange={(e) => setOwnerId(e.target.value)} placeholder="24-character account ID" maxLength={24} required /></label>
        <label className="grid gap-2 text-sm font-medium text-text-secondary">Wallet owner type<Select value={ownerType} onChange={(e) => setOwnerType(e.target.value as 'PATIENT' | 'CLINIC')}><option value="PATIENT">Patient</option><option value="CLINIC">Clinic</option></Select></label>
        <div className="flex items-end"><Button size="sm" disabled={busy || !/^[a-f\d]{24}$/i.test(ownerId.trim())}>Inspect wallet</Button></div>
      </form>
      {error ? <ErrorState message={error} /> : busy ? <LoadingState label="Loading wallet…" /> : balance ? <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3 sm:px-5">
        <div className="rounded-lg border border-border p-4"><span className="text-xs text-text-muted">AVAILABLE</span><p className="mb-0 text-xl font-semibold">{money(balance.availableMinor)}</p></div>
        <div className="rounded-lg border border-border p-4"><span className="text-xs text-text-muted">PENDING</span><p className="mb-0 text-xl font-semibold">{money(balance.pendingMinor)}</p></div>
        <div className="rounded-lg border border-border p-4"><span className="text-xs text-text-muted">OWNER</span><p className="mb-0 truncate text-sm font-semibold">{balance.ownerType} · {balance.ownerId}</p></div>
      </div> : <EmptyState>Enter a patient or clinic ID to inspect its wallet.</EmptyState>}
      {entries.length ? <DataTable headers={['ENTRY','TYPE','STATUS','AMOUNT','SOURCE','DATE']}>
        {entries.map((entry) => <tr key={entry.entryId}><td className={tdClass}><CellTitle title={entry.entryId.slice(-8)} lines={[entry.description]} /></td><td className={tdClass}>{entry.type}</td><td className={tdClass}><Badge>{entry.status}</Badge></td><td className={tdClass}>{money(entry.amountMinor)}</td><td className={tdClass}><CellTitle title={entry.sourceType} lines={[entry.sourceId]} /></td><td className={tdClass}>{new Date(entry.createdAt).toLocaleString()}</td></tr>)}
      </DataTable> : balance ? <EmptyState>No ledger entries for this wallet.</EmptyState> : null}
    </Card>
  </>;
}
