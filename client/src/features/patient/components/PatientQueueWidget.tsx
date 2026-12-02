import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { patientQueueService, type PatientQueueEntry } from '@/features/patient/services/patientQueueService';
import { getErrorMessage } from '@/shared/lib/http';

const activeStatuses = new Set<PatientQueueEntry['status']>(['WAITING', 'IN_CONSULTATION']);

export function PatientQueueWidget() {
  const [entries, setEntries] = useState<PatientQueueEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    try {
      setEntries(await patientQueueService.list());
      setError('');
      setLoaded(true);
    } catch (reason) {
      setError(getErrorMessage(reason, 'Could not update your queue status.'));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const initialRefresh = window.setTimeout(() => { void refresh(); }, 0);
    const timer = window.setInterval(() => { void refresh(true); }, 15_000);
    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(timer);
    };
  }, [refresh]);

  const activeEntries = useMemo(() => entries.filter((entry) => activeStatuses.has(entry.status)), [entries]);
  if (!loaded || activeEntries.length === 0) return null;

  return <Card className="mt-0 min-w-0 overflow-hidden border-primary/15 shadow-sm">
    <div className="grid gap-3 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div><p className="m-0 text-xs font-semibold uppercase tracking-[0.12em] text-primary-hover">TODAY AT THE CLINIC</p><h2 className="mb-0 mt-1 text-base font-semibold text-text-primary">Your queue status</h2></div>
        <Button size="xs" variant="secondary" disabled={refreshing} onClick={() => void refresh(true)}>{refreshing ? 'Updating…' : 'Refresh'}</Button>
      </div>
      {error ? <p role="status" className="m-0 text-xs text-warning">Showing your last update. Could not refresh just now.</p> : null}
      <div className="grid gap-2">{activeEntries.map((entry) => {
        const inConsultation = entry.status === 'IN_CONSULTATION';
        return <article key={`${entry.createdAt}-${entry.tokenNumber}`} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg border border-border bg-page/60 p-3">
          <div className="grid size-14 place-items-center rounded-lg bg-primary-soft text-center text-primary-hover"><span><span className="block text-[9px] font-bold uppercase tracking-wide">Token</span><strong className="block text-xl leading-tight tabular-nums">{entry.tokenNumber}</strong></span></div>
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong className="text-sm text-text-primary">{inConsultation ? 'It’s your turn' : 'You’re checked in'}</strong><span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${inConsultation ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'}`}>{inConsultation ? 'In consultation' : 'Waiting'}</span></div><p className="mb-0 mt-1 truncate text-xs text-text-secondary">{entry.clinicName}</p><p className="mb-0 mt-0.5 truncate text-xs text-text-muted">{entry.doctorName} · {entry.localDate}</p></div>
        </article>;
      })}</div>
      <p className="m-0 text-[11px] text-text-muted">Status refreshes automatically every 15 seconds.</p>
    </div>
  </Card>;
}
