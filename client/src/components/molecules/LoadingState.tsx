import { Skeleton } from '@/components/atoms/Skeleton';

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return <div role="status" aria-live="polite" aria-label={label} aria-busy="true" className="grid gap-4 px-4 py-5">
    <span className="sr-only">{label}</span>
    <div className="grid gap-3 sm:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <div key={index} className="rounded-lg border border-border bg-surface-elevated p-4"><Skeleton className="h-3 w-2/5" /><Skeleton className="mt-4 h-6 w-3/5" /><Skeleton className="mt-3 h-3 w-4/5" /></div>)}</div>
    <div className="overflow-hidden rounded-lg border border-border bg-surface-elevated p-4"><Skeleton className="h-4 w-1/3" /><div className="mt-4 grid gap-3">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-10 w-full" />)}</div></div>
  </div>;
}
