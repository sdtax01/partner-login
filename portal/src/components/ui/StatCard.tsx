import type { ReactNode } from 'react';
import { Skeleton } from './Skeleton';
import { cn } from '@/lib/cn';

export function StatCard({ label, value, hint, icon, loading, tone = 'default', className }: {
  label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; loading?: boolean; tone?: 'default' | 'gold' | 'navy' | 'danger'; className?: string;
}) {
  const dark = tone === 'navy';
  return (
    <div
      className={cn('card relative overflow-hidden p-4 sm:p-5', dark && 'border-navy-900 bg-navy-900 text-white', tone === 'gold' && 'border-gold-300 bg-gold-50', className)}
      aria-busy={loading || undefined}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={cn('text-xs font-semibold uppercase tracking-wide', dark ? 'text-navy-200' : 'text-ink-muted')}>{label}</p>
        {icon && <span aria-hidden className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', dark ? 'bg-white/10 text-gold-300' : 'bg-navy-50 text-navy-700')}>{icon}</span>}
      </div>
      {loading ? (
        <>
          <Skeleton className="mt-3 h-8 w-24" />
          <span className="sr-only" role="status">Loading {label}</span>
        </>
      ) : (
        <p className={cn('tabular mt-2 font-serif text-2xl font-semibold sm:text-3xl', tone === 'danger' ? 'text-danger-700' : dark ? 'text-white' : 'text-ink')}>{value}</p>
      )}
      {hint && !loading && <p className={cn('mt-1 text-xs', dark ? 'text-navy-200' : 'text-ink-muted')}>{hint}</p>}
    </div>
  );
}
