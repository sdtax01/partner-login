import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { Button } from './Button';
import { EmptyState, ErrorState } from './EmptyState';
import { Skeleton } from './Skeleton';
import { Select } from './FormField';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Presence makes the column sortable. */
  sortValue?: (row: T) => string | number | null | undefined;
  align?: 'left' | 'right';
  /** Mobile card: the primary column is rendered as the card title (no label). */
  primary?: boolean;
  /** Hide this column in the mobile card layout. */
  hideOnMobile?: boolean;
  className?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  /** Accessible name of the table. */
  label: string;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: ReactNode;
  emptyAction?: ReactNode;
  pageSize?: number;
  /** Row activation (click / Enter / Space on the focused row). Pair with a real link/button in a cell for AT users. */
  onRowActivate?: (row: T) => void;
  initialSort?: { key: string; dir: 'asc' | 'desc' };
}

function compare(a: string | number | null | undefined, b: string | number | null | undefined): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'en-IN', { numeric: true, sensitivity: 'base' });
}

export function DataTable<T>({ columns, rows, rowKey, label, loading, error, onRetry, emptyTitle = 'Nothing to show yet', emptyDescription, emptyAction, pageSize = 10, onRowActivate, initialSort }: DataTableProps<T>) {
  const desktop = useIsDesktop();
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(initialSort ?? null);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    const list = rows ?? [];
    const col = columns.find((c) => c.key === sort?.key);
    if (!sort || !col?.sortValue) return list;
    const sv = col.sortValue;
    const f = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((x, y) => f * compare(sv(x), sv(y)));
  }, [rows, columns, sort]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  useEffect(() => { if (page > pages - 1) setPage(pages - 1); }, [page, pages]);
  const slice = sorted.slice(page * pageSize, page * pageSize + pageSize);

  const toggle = (key: string) => setSort((s) => (s?.key === key ? (s.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' }));

  if (error && !rows?.length) return <ErrorState error={error} onRetry={onRetry} />;
  if (loading) {
    return (
      <div aria-busy="true" className="space-y-3 p-4">
        <span role="status" className="sr-only">Loading {label}</span>
        {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-12" />)}
      </div>
    );
  }
  if (!sorted.length) return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;

  const sortable = columns.filter((c) => c.sortValue);
  const activate = (row: T) => onRowActivate?.(row);

  return (
    <div>
      {error ? <p role="alert" className="border-b border-danger-600/20 bg-danger-50 px-4 py-2 text-sm text-danger-700">Could not refresh. Showing the last loaded data. {onRetry && <button className="font-semibold underline" onClick={onRetry}>Retry</button>}</p> : null}
      {desktop ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <caption className="sr-only">{label}</caption>
            <thead>
              <tr className="border-b border-line bg-ivory">
                {columns.map((c) => {
                  const active = sort?.key === c.key;
                  return (
                    <th key={c.key} scope="col" aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : c.sortValue ? 'none' : undefined}
                      className={cn('px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-muted', c.align === 'right' && 'text-right')}>
                      {c.sortValue ? (
                        <button type="button" onClick={() => toggle(c.key)} className={cn('inline-flex min-h-[32px] items-center gap-1 rounded hover:text-ink', c.align === 'right' && 'flex-row-reverse')}>
                          {c.header}
                          {active ? (sort!.dir === 'asc' ? <ArrowUp className="h-3.5 w-3.5" aria-hidden /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden />) : <ArrowUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden />}
                        </button>
                      ) : c.header}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {slice.map((row) => (
                <tr
                  key={rowKey(row)}
                  className={cn('border-b border-line/70 last:border-0', onRowActivate && 'cursor-pointer hover:bg-gold-50/60 focus-visible:bg-gold-50')}
                  {...(onRowActivate ? {
                    tabIndex: 0,
                    onClick: (e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest('a,button,input,select,textarea')) activate(row); },
                    onKeyDown: (e: React.KeyboardEvent) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); activate(row); } },
                  } : {})}
                >
                  {columns.map((c) => <td key={c.key} className={cn('px-4 py-3 align-middle', c.align === 'right' && 'tabular text-right', c.className)}>{c.cell(row)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div>
          {sortable.length > 0 && (
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <label htmlFor="dt-sort" className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Sort</label>
              <Select id="dt-sort" className="!min-h-[44px] flex-1" value={sort ? `${sort.key}:${sort.dir}` : ''}
                onChange={(e) => { const [key, dir] = e.target.value.split(':'); setSort(key ? { key, dir: dir as 'asc' | 'desc' } : null); }}>
                <option value="">Default order</option>
                {sortable.flatMap((c) => [<option key={`${c.key}a`} value={`${c.key}:asc`}>{c.header} (low to high)</option>, <option key={`${c.key}d`} value={`${c.key}:desc`}>{c.header} (high to low)</option>])}
              </Select>
            </div>
          )}
          <ul aria-label={label} className="divide-y divide-line/70">
            {slice.map((row) => {
              const primary = columns.find((c) => c.primary) ?? columns[0]!;
              return (
                <li key={rowKey(row)} className="px-4 py-3.5">
                  <div className="font-semibold text-ink">{primary.cell(row)}</div>
                  <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                    {columns.filter((c) => c !== primary && !c.hideOnMobile).map((c) => (
                      <div key={c.key} className="contents">
                        <dt className="text-ink-muted">{c.header}</dt>
                        <dd className="min-w-0 break-words text-right text-ink">{c.cell(row)}</dd>
                      </div>
                    ))}
                  </dl>
                  {onRowActivate && <Button size="sm" variant="secondary" className="mt-3 w-full" onClick={() => activate(row)}>View details</Button>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {pages > 1 && (
        <nav aria-label={`${label} pagination`} className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
          <p className="text-ink-muted" aria-live="polite">Page {page + 1} of {pages} · {sorted.length} total</p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous page"><ChevronLeft className="h-4 w-4" aria-hidden /></Button>
            <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} aria-label="Next page"><ChevronRight className="h-4 w-4" aria-hidden /></Button>
          </div>
        </nav>
      )}
    </div>
  );
}
