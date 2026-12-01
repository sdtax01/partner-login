import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBanner, ErrorState } from '@/components/ui/EmptyState';
import { SelectField } from '@/components/ui/FormField';
import type { Client } from '@/lib/types';

/** Shared loading / error / empty handling for a query, so every page treats the four states the same way. */
export function QueryView<T>({ query, label, isEmpty, empty, skeletonRows = 3, skeletonClass = 'h-16', children }: {
  query: UseQueryResult<T>;
  /** Used in the screen-reader loading message: "Loading {label}". */
  label: string;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  skeletonRows?: number;
  skeletonClass?: string;
  children: (data: T) => ReactNode;
}) {
  if (query.isPending) {
    return (
      <div aria-busy="true" className="space-y-3">
        <span role="status" className="sr-only">Loading {label}</span>
        {Array.from({ length: skeletonRows }, (_, i) => <Skeleton key={i} className={skeletonClass} />)}
      </div>
    );
  }
  if (query.isError && query.data === undefined) return <ErrorState error={query.error} onRetry={() => void query.refetch()} title={`We could not load ${label}`} />;
  const data = query.data as T;
  return (
    <>
      {query.isError && <div className="mb-3"><ErrorBanner error={query.error} onRetry={() => void query.refetch()} /></div>}
      {isEmpty?.(data) ? empty : children(data)}
    </>
  );
}

export const clientName = (c: Pick<Client, 'contact_person' | 'business_name'> | null | undefined): string =>
  c ? (c.business_name ? `${c.contact_person} (${c.business_name})` : c.contact_person) : 'Client';

/** A labelled client picker. Clients are the partner's own rows (RLS), passed in by the caller. */
export function ClientSelectField({ clients, value, onChange, error, label = 'Client', hint, loading, required = true }: {
  clients: Pick<Client, 'id' | 'contact_person' | 'business_name'>[]; value: string; onChange: (id: string) => void; error?: string | null;
  label?: string; hint?: ReactNode; loading?: boolean; required?: boolean;
}) {
  return (
    <SelectField label={label} value={value} onChange={(e) => onChange(e.target.value)} error={error} hint={hint} required={required} disabled={loading}>
      <option value="">{loading ? 'Loading clients…' : 'Choose a client…'}</option>
      {clients.map((c) => <option key={c.id} value={c.id}>{clientName(c)}</option>)}
    </SelectField>
  );
}

/** Small uppercase section label used inside cards and modals. */
export function SectionTitle({ id, children }: { id?: string; children: ReactNode }) {
  return <h2 id={id} className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">{children}</h2>;
}
