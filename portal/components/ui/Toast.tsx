import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/cn';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem { id: number; kind: ToastKind; message: string }
interface ToastApi { success: (m: string) => void; error: (m: string) => void; info: (m: string) => void }

const Ctx = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('useToast must be used inside <ToastProvider>');
  return c;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const push = useCallback((kind: ToastKind, message: string) => {
    const id = ++seq.current;
    setItems((l) => [...l.slice(-3), { id, kind, message }]);
    setTimeout(() => dismiss(id), kind === 'error' ? 8000 : 4500);
  }, [dismiss]);
  const api = useMemo<ToastApi>(() => ({ success: (m) => push('success', m), error: (m) => push('error', m), info: (m) => push('info', m) }), [push]);
  const Icon = { success: CheckCircle2, error: AlertCircle, info: Info };
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-end">
        {/* Two persistent live regions so screen readers announce additions reliably */}
        <div role="status" aria-live="polite" className="flex w-full flex-col items-center gap-2 sm:items-end">
          {items.filter((t) => t.kind !== 'error').map((t) => <ToastCard key={t.id} t={t} onClose={dismiss} Icon={Icon[t.kind]} />)}
        </div>
        <div role="alert" aria-live="assertive" className="flex w-full flex-col items-center gap-2 sm:items-end">
          {items.filter((t) => t.kind === 'error').map((t) => <ToastCard key={t.id} t={t} onClose={dismiss} Icon={Icon.error} />)}
        </div>
      </div>
    </Ctx.Provider>
  );
}

function ToastCard({ t, onClose, Icon }: { t: ToastItem; onClose: (id: number) => void; Icon: typeof Info }) {
  return (
    <div className={cn('pointer-events-auto flex w-full max-w-sm animate-pop-in items-start gap-3 rounded-xl border bg-white p-3 pr-2 shadow-pop',
      t.kind === 'success' && 'border-success-600/40', t.kind === 'error' && 'border-danger-600/40', t.kind === 'info' && 'border-navy-200')}>
      <Icon aria-hidden className={cn('mt-0.5 h-5 w-5 shrink-0', t.kind === 'success' && 'text-success-600', t.kind === 'error' && 'text-danger-600', t.kind === 'info' && 'text-info-600')} />
      <p className="flex-1 text-sm text-ink">{t.message}</p>
      <button type="button" onClick={() => onClose(t.id)} aria-label="Dismiss notification" className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-navy-50"><X className="h-4 w-4" aria-hidden /></button>
    </div>
  );
}
