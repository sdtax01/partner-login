import { useEffect, useId, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { TextareaField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/FormField';
import { errorMessage } from '@/lib/errors';
import { validateReason } from './logic';

export function DetailRow({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] gap-2 py-1.5 text-sm">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children || <span className="text-ink-muted">Not provided</span>}</dd>
    </div>
  );
}

export function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return <h3 id={id} className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">{children}</h3>;
}

export function SearchBox({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder?: string }) {
  const id = useId();
  return (
    <div className="relative min-w-0 flex-1 sm:max-w-sm">
      <label htmlFor={id} className="sr-only">{label}</label>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
      <Input id={id} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? label} className="pl-9" autoComplete="off" />
    </div>
  );
}

/**
 * Confirm modal for destructive/consequential actions whose RPC takes a reason. The reason is validated here and again by the database.
 * Stays open and shows the server's message when the call fails.
 */
export function ReasonDialog({ open, title, description, label = 'Reason', confirmLabel, danger, minLength, onConfirm, onClose, children }: {
  open: boolean; title: string; description?: string; label?: string; confirmLabel: string; danger?: boolean; minLength?: number;
  onConfirm: (reason: string) => Promise<unknown>; onClose: () => void; children?: ReactNode;
}) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => { if (open) { setReason(''); setTouched(false); setFailure(null); } }, [open]);
  const problem = validateReason(reason, minLength);

  const submit = async () => {
    setTouched(true);
    if (problem) return;
    setBusy(true); setFailure(null);
    try { await onConfirm(reason.trim()); onClose(); } catch (e) { setFailure(errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} description={description} size="sm" dismissible={!busy}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={() => void submit()} loading={busy}>{confirmLabel}</Button>
      </>}>
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="space-y-3">
        {children}
        <TextareaField label={label} required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} onBlur={() => setTouched(true)} error={touched ? problem : null} data-autofocus />
        {failure && <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-700">{failure}</p>}
      </form>
    </Modal>
  );
}

/** A confirm that runs an async action and keeps the dialog open with the server's message on failure. */
export function AsyncConfirm({ open, title, message, confirmLabel, danger, onConfirm, onClose, children }: {
  open: boolean; title: string; message?: ReactNode; confirmLabel: string; danger?: boolean; onConfirm: () => Promise<unknown>; onClose: () => void; children?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => { if (open) setFailure(null); }, [open]);
  const run = async () => {
    setBusy(true); setFailure(null);
    try { await onConfirm(); onClose(); } catch (e) { setFailure(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" dismissible={!busy}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy} data-autofocus>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={() => void run()} loading={busy}>{confirmLabel}</Button>
      </>}>
      <div className="space-y-3">
        {message && <p className="text-sm text-ink-soft">{message}</p>}
        {children}
        {failure && <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-700">{failure}</p>}
      </div>
    </Modal>
  );
}
