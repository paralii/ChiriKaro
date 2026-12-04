import { Button } from '@/components/atoms/Button';

export function ErrorState({ message = 'This information could not be loaded.', onRetry }: { message?: string; onRetry?: () => void }) {
  return <div role="alert" className="mx-4 my-4 rounded-lg border border-danger/25 bg-danger-soft px-4 py-5 text-center sm:mx-5"><p className="m-0 text-sm text-danger">{message}</p>{onRetry ? <Button type="button" size="xs" variant="secondary" className="mt-3" onClick={onRetry}>Try again</Button> : null}</div>;
}
