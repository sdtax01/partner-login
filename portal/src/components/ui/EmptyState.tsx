import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, WifiOff } from 'lucide-react';
import { Button } from './Button';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';

export function EmptyState({ title, description, icon, action, className }: { title: string; description?: ReactNode; icon?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gold-50 text-gold-700 ring-1 ring-gold-200">{icon ?? <Inbox className="h-6 w-6" aria-hidden />}</div>
      <h3 className="font-serif text-lg font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Shows a friendly message for any error plus a Retry button when the failure is retryable. */
export function ErrorState({ error, onRetry, title = 'We could not load this', className }: { error: unknown; onRetry?: () => void; title?: string; className?: string }) {
  const e = toAppError(error);
  const network = e.kind === 'network';
  return (
    <div role="alert" className={cn('flex flex-col items-center px-6 py-10 text-center', className)}>
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-danger-50 text-danger-600">
        {network ? <WifiOff className="h-5 w-5" aria-hidden /> : <AlertTriangle className="h-5 w-5" aria-hidden />}
      </div>
      <h3 className="font-serif text-lg font-semibold">{network ? 'You appear to be offline' : title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-muted">{e.message}</p>
      {onRetry && <Button className="mt-4" variant="secondary" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

/** Inline banner variant (e.g. refetch failed while stale data is on screen). */
export function ErrorBanner({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = toAppError(error);
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-600/30 bg-danger-50 px-4 py-3 text-sm text-danger-700">
      <span className="flex items-center gap-2">{e.kind === 'network' ? <WifiOff className="h-4 w-4" aria-hidden /> : <AlertTriangle className="h-4 w-4" aria-hidden />}{e.message}</span>
      {onRetry && <Button size="sm" variant="secondary" onClick={onRetry}>Retry</Button>}
    </div>
  );
}
