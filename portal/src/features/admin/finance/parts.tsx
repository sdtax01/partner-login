import { useId, useMemo, useState, useEffect, type FormEvent, type ReactNode } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/FormField';
import { FormField } from '@/components/ui/FormField';
import { errorMessage } from '@/lib/errors';
import { formatInr } from '@/lib/format';
import type { ClientPick } from './types';
import { clientLabel } from './logic';

export const money = (v: unknown) => <span className="tabular whitespace-nowrap">{formatInr(v, { fractionDigits: 2 })}</span>;

/** A form inside a modal. Stays open and shows the database's message when the action fails. */
export function FormDialog({ open, title, description, submitLabel, danger, onSubmit, onClose, children, size = 'md' }: {
  open: boolean; title: string; description?: string; submitLabel: string; danger?: boolean; size?: 'sm' | 'md' | 'lg';
  onSubmit: () => Promise<unknown>; onClose: () => void; children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => { if (open) setFailure(null); }, [open]);
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true); setFailure(null);
    try { await onSubmit(); onClose(); } catch (err) { setFailure(errorMessage(err)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={title} description={description} size={size} dismissible={!busy}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={() => void submit()} loading={busy}>{submitLabel}</Button>
      </>}>
      <form onSubmit={(e) => void submit(e)} className="space-y-3" noValidate>
        {children}
        {failure && <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-700">{failure}</p>}
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden>Submit</button>
      </form>
    </Modal>
  );
}

/** Searchable client picker: a filter box narrowing a native select (keyboard and screen-reader friendly). */
export function ClientSelect({ label = 'Client', clients, value, onChange, error, loading, disabled }: {
  label?: string; clients: ClientPick[] | undefined; value: string; onChange: (id: string) => void; error?: string | null; loading?: boolean; disabled?: boolean;
}) {
  const [q, setQ] = useState('');
  const id = useId();
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = (clients ?? []).filter((c) => !t || `${c.contact_person} ${c.business_name ?? ''}`.toLowerCase().includes(t));
    const sel = (clients ?? []).find((c) => c.id === value);
    return sel && !list.includes(sel) ? [sel, ...list] : list;
  }, [clients, q, value]);
  return (
    <div className="space-y-1.5">
      <label htmlFor={`${id}-q`} className="sr-only">Filter clients</label>
      <Input id={`${id}-q`} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter clients by name" autoComplete="off" disabled={disabled} />
      <FormField label={label} required error={error}>
        {(p) => (
          <Select {...p} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled || loading}>
            <option value="">{loading ? 'Loading clients…' : shown.length ? 'Choose a client…' : 'No client matches'}</option>
            {shown.map((c) => <option key={c.id} value={c.id}>{clientLabel(c)}</option>)}
          </Select>
        )}
      </FormField>
    </div>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warning'; children: ReactNode }) {
  return <p role="note" className={tone === 'warning' ? 'rounded-lg bg-gold-50 px-3 py-2 text-sm text-gold-800' : 'rounded-lg bg-navy-50 px-3 py-2 text-sm text-ink-soft'}>{children}</p>;
}
