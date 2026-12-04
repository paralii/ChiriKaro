export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return <div role="status" aria-live="polite" className="flex items-center justify-center gap-3 px-4 py-10 text-sm text-text-muted"><span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-border-strong border-t-primary" />{label}</div>;
}
