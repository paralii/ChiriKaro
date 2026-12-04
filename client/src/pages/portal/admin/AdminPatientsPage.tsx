import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Badge } from '@/components/atoms/Badge';
import { Card } from '@/components/atoms/Card';
import { Input } from '@/components/atoms/Input';
import { Select } from '@/components/atoms/Select';
import { Form } from '@/components/atoms/Form';
import { EmptyState } from '@/components/molecules/EmptyState';
import { Notices } from '@/components/molecules/Notices';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { DataTable, CellTitle, tdClass } from '@/components/molecules/DataTable';
import { superAdminService } from '@/features/admin/services/superAdminService';
import { useAction } from '@/shared/hooks/useAction';
import type { SuperAdminPatient } from '@/shared/types';
import { ListPagination } from '@/components/molecules/ListPagination';
import { LoadingState } from '@/components/molecules/LoadingState';
import { ErrorState } from '@/components/molecules/ErrorState';

export default function AdminPatientsPage() {
  const [patients, setPatients] = useState<SuperAdminPatient[]>([]);
  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [searchDraft, setSearchDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<SuperAdminPatient | null>(null);
  const { busy, error, message, run } = useAction();

  const load = useCallback(() => run(async () => {
    const result = await superAdminService.listPatients(page, 20, search, status);
    setPatients(result.items);
    setPage(result.page);
    setTotalItems(result.totalItems);
    setTotalPages(result.totalPages);
  }, { fallback: 'Could not load patients.' }), [page, run, search, status]);

  useEffect(() => { void load(); }, [load]);

  const applyFilters = (event: React.FormEvent) => {
    event.preventDefault();
    setSearch(searchDraft.trim());
    setStatus(statusDraft);
    setPage(1);
  };
  const resetFilters = () => { setSearchDraft(''); setStatusDraft(''); setSearch(''); setStatus(''); setPage(1); };

  const setPatientStatus = (patient: SuperAdminPatient) => {
    const blocking = patient.status === 'ACTIVE';
    const action = blocking ? 'Block' : 'Unblock';
    if (!window.confirm(`${action} patient ${patient.name}?`)) return;
    void run(async () => {
      const updated = await superAdminService.updatePatientStatus(patient.id, blocking ? 'SUSPENDED' : 'ACTIVE');
      const leavesCurrentFilter = status && status !== updated.status;
      setPatients((current) => leavesCurrentFilter
        ? current.filter((item) => item.id !== updated.id)
        : current.map((item) => item.id === updated.id ? { ...item, ...updated } : item));
      if (leavesCurrentFilter) {
        const nextCount = Math.max(0, totalItems - 1);
        setTotalItems(nextCount);
        setTotalPages(Math.ceil(nextCount / 20));
      }
      setSelectedPatient((current) => current?.id === updated.id ? { ...current, ...updated } : current);
    }, { success: `Patient ${blocking ? 'blocked' : 'unblocked'}.`, fallback: `Could not ${action.toLowerCase()} patient.` });
  };

  const showDetails = (id: string) => void run(async () => setSelectedPatient(await superAdminService.getPatient(id)), { fallback: 'Could not load patient details.' });

  return <>
    <Notices error={error} message={message} />
    <Card className="overflow-hidden">
      <SectionHeading title="Patient directory" description={`${totalItems} patient${totalItems === 1 ? '' : 's'} found`} action={<Badge>PAGE {page}{totalPages ? ` OF ${totalPages}` : ''}</Badge>} />
      <Form onSubmit={applyFilters} className="grid grid-cols-1 items-end gap-4 bg-page px-4 pb-4 sm:mx-4 sm:mb-4 sm:grid-cols-2 sm:rounded-lg sm:p-4 lg:grid-cols-[minmax(0,1fr)_220px_auto]">
        <label className="grid gap-2 text-sm font-medium text-text-secondary">Search patients<Input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} maxLength={100} placeholder="Name or email" /></label>
        <label className="grid gap-2 text-sm font-medium text-text-secondary">Status<Select value={statusDraft} onChange={(event) => setStatusDraft(event.target.value)}><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Blocked</option></Select></label>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-1"><Button size="sm" disabled={busy}>Apply</Button><Button type="button" size="sm" variant="ghost" disabled={busy || (!searchDraft && !statusDraft && !search && !status)} onClick={resetFilters}>Reset</Button></div>
      </Form>
      {error ? <ErrorState message={error} onRetry={() => void load()} /> : busy && !patients.length ? <LoadingState label="Loading patients…" /> : !patients.length ? <EmptyState>No patients match these filters.</EmptyState> : (
        <DataTable headers={['PATIENT', 'EMAIL', 'STATUS', 'REGISTERED', 'ACTIONS']}>
          {patients.map((patient) => <tr key={patient.id}>
            <td className={tdClass}><CellTitle title={patient.name} /></td>
            <td className={tdClass}>{patient.email}</td>
            <td className={tdClass}><Badge tone={patient.status === 'ACTIVE' ? 'approved' : 'blocked'}>{patient.status === 'ACTIVE' ? 'ACTIVE' : 'BLOCKED'}</Badge></td>
            <td className={tdClass}>{new Date(patient.createdAt).toLocaleDateString()}</td>
            <td className={tdClass}><div className="flex gap-1"><Button size="xs" variant="ghost" disabled={busy} onClick={() => showDetails(patient.id)}>Details</Button><Button size="xs" variant="ghost" disabled={busy} onClick={() => setPatientStatus(patient)}>{patient.status === 'ACTIVE' ? 'Block' : 'Unblock'}</Button></div></td>
          </tr>)}
        </DataTable>
      )}
      <ListPagination page={page} totalPages={totalPages} totalItems={totalItems} busy={busy} onPageChange={setPage} />
    </Card>
    {selectedPatient ? <div role="dialog" aria-modal="true" aria-label="Patient details" className="fixed inset-0 z-50 grid place-items-center bg-text-primary/60 p-3 sm:p-4" onClick={() => setSelectedPatient(null)}>
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto" onClick={(event) => event.stopPropagation()}><Card className="overflow-hidden">
        <SectionHeading title={selectedPatient.name} description="Patient account details" action={<Button size="xs" variant="ghost" onClick={() => setSelectedPatient(null)}>Close</Button>} />
        <dl className="grid grid-cols-[minmax(6rem,0.45fr)_minmax(0,1fr)] gap-x-3 gap-y-3 px-4 py-4 text-sm leading-relaxed sm:gap-x-4 sm:px-5">
          <dt className="text-text-muted">Email</dt><dd className="m-0 wrap-break-word text-text-primary">{selectedPatient.email}</dd>
          <dt className="text-text-muted">Status</dt><dd className="m-0 wrap-break-word text-text-primary">{selectedPatient.status === 'ACTIVE' ? 'Active' : 'Blocked'}</dd>
          <dt className="text-text-muted">Registered</dt><dd className="m-0 wrap-break-word text-text-primary">{new Date(selectedPatient.createdAt).toLocaleString()}</dd>
          <dt className="text-text-muted">Last updated</dt><dd className="m-0 wrap-break-word text-text-primary">{selectedPatient.updatedAt ? new Date(selectedPatient.updatedAt).toLocaleString() : '—'}</dd>
        </dl>
        <div className="flex justify-end border-t border-border p-4"><Button size="sm" variant="ghost" onClick={() => setPatientStatus(selectedPatient)}>{selectedPatient.status === 'ACTIVE' ? 'Block patient' : 'Unblock patient'}</Button></div>
      </Card></div>
    </div> : null}
  </>;
}
