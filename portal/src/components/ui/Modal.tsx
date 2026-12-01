import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from './Button';

const FOCUSABLE = 'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  variant?: 'dialog' | 'drawer';
  side?: 'left' | 'right';
  size?: 'sm' | 'md' | 'lg';
  /** Block ESC / backdrop dismissal while a request is in flight. */
  dismissible?: boolean;
}

/** Accessible dialog/drawer: role=dialog, aria-modal, focus trap, ESC, backdrop click, scroll lock, focus restored to the opener. */
export function Modal({ open, onClose, title, description, children, footer, variant = 'dialog', side = 'right', size = 'md', dismissible = true }: ModalProps) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const canClose = useRef(dismissible);
  canClose.current = dismissible;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const node = panel.current;
    const first = node?.querySelector<HTMLElement>('[data-autofocus]') ?? node?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? node)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && canClose.current) { e.stopPropagation(); closeRef.current(); return; }
      if (e.key !== 'Tab' || !node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) { e.preventDefault(); node.focus(); return; }
      const a = items[0]!; const z = items[items.length - 1]!;
      if (e.shiftKey && (document.activeElement === a || document.activeElement === node)) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = prevOverflow;
      if (opener && document.contains(opener)) opener.focus();
    };
  }, [open]);

  if (!open) return null;
  const drawer = variant === 'drawer';
  return createPortal(
    <div className="fixed inset-0 z-50" data-modal-root>
      <div className="absolute inset-0 animate-fade-in bg-navy-950/55 backdrop-blur-[2px]" onClick={() => dismissible && onClose()} aria-hidden />
      <div className={cn('absolute inset-0 flex p-0', drawer ? (side === 'left' ? 'justify-start' : 'justify-end') : 'items-end justify-center sm:items-center sm:p-6')} style={{ pointerEvents: 'none' }}>
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descId : undefined}
          tabIndex={-1}
          style={{ pointerEvents: 'auto' }}
          className={cn(
            'flex max-h-full w-full flex-col bg-white shadow-pop outline-none',
            drawer ? cn('h-full', side === 'left' ? 'max-w-xs animate-slide-right' : 'max-w-xl animate-slide-left') : cn('animate-pop-in rounded-t-2xl sm:rounded-2xl', size === 'sm' ? 'sm:max-w-md' : size === 'lg' ? 'sm:max-w-3xl' : 'sm:max-w-xl'),
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <h2 id={titleId} className="font-serif text-xl font-semibold">{title}</h2>
              {description && <p id={descId} className="mt-0.5 text-sm text-ink-muted">{description}</p>}
            </div>
            <button type="button" onClick={onClose} disabled={!dismissible} aria-label="Close dialog" className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-navy-50 hover:text-ink disabled:opacity-50">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-ivory px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger, loading, onConfirm, onCancel, children }: {
  open: boolean; title: string; message?: ReactNode; confirmLabel?: string; cancelLabel?: string; danger?: boolean; loading?: boolean;
  onConfirm: () => void; onCancel: () => void; children?: ReactNode;
}) {
  return (
    <Modal
      open={open} onClose={onCancel} title={title} size="sm" dismissible={!loading}
      footer={<>
        <Button variant="secondary" onClick={onCancel} disabled={loading} data-autofocus>{cancelLabel}</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
      </>}
    >
      {message && <p className="text-sm text-ink-soft">{message}</p>}
      {children}
    </Modal>
  );
}
