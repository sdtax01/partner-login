import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Disclosure popover: button[aria-expanded] + panel. Closes on ESC (focus returns to the button), outside click and focus leaving. */
export function Popover({ trigger, label, children, align = 'right', panelClassName, onOpenChange }: {
  trigger: ReactNode; label: string; children: (close: () => void) => ReactNode; align?: 'left' | 'right'; panelClassName?: string; onOpenChange?: (o: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  const set = (o: boolean) => { setOpen(o); onOpenChange?.(o); };

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) set(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { set(false); btn.current?.focus(); } };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <div ref={root} className="relative" onBlur={(e) => { if (open && !root.current?.contains(e.relatedTarget as Node | null)) set(false); }}>
      <button ref={btn} type="button" aria-label={label} aria-expanded={open} aria-controls={id} aria-haspopup="true" onClick={() => set(!open)}
        className="relative grid min-h-[44px] min-w-[44px] place-items-center rounded-lg text-navy-800 hover:bg-navy-50">
        {trigger}
      </button>
      {open && (
        <div id={id} className={cn('absolute z-40 mt-2 max-h-[80vh] animate-pop-in overflow-auto rounded-xl border border-line bg-white shadow-pop', align === 'right' ? 'right-0' : 'left-0', panelClassName)}>
          {children(() => { set(false); btn.current?.focus(); })}
        </div>
      )}
    </div>
  );
}
