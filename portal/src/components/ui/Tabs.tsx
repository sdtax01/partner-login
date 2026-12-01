import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem { id: string; label: string; count?: number }

/** WAI-ARIA tabs with roving tabindex and arrow/Home/End keys. Render panel content with <TabPanel>. */
export function Tabs({ tabs, value, onChange, label, className }: { tabs: TabItem[]; value: string; onChange: (id: string) => void; label: string; className?: string }) {
  const base = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const move = (e: KeyboardEvent, idx: number) => {
    const n = tabs.length;
    const next = e.key === 'ArrowRight' ? (idx + 1) % n : e.key === 'ArrowLeft' ? (idx - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    const t = tabs[next]!;
    onChange(t.id);
    refs.current[t.id]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className={cn('flex gap-1 overflow-x-auto rounded-xl bg-navy-50 p-1', className)}>
      {tabs.map((t, i) => {
        const selected = t.id === value;
        return (
          <button
            key={t.id} ref={(el) => { refs.current[t.id] = el; }} role="tab" type="button" id={`${base}-tab-${t.id}`} aria-selected={selected} aria-controls={`${base}-panel-${t.id}`}
            tabIndex={selected ? 0 : -1} onClick={() => onChange(t.id)} onKeyDown={(e) => move(e, i)}
            className={cn('min-h-[40px] whitespace-nowrap rounded-lg px-3.5 text-sm font-semibold transition-colors max-md:min-h-[44px]', selected ? 'bg-white text-navy-900 shadow-sm' : 'text-ink-soft hover:text-navy-900')}
          >
            {t.label}
            {t.count !== undefined && <span className={cn('ml-1.5 rounded-full px-1.5 py-0.5 text-xs', selected ? 'bg-gold-100 text-gold-800' : 'bg-white/70 text-ink-muted')}>{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
/** Pair with <Tabs>: pass the same `base` is not needed; panel ids are derived by consumers that care (labelledby via aria-label). */
export function TabPanel({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <div role="tabpanel" aria-label={label} tabIndex={0} className={cn('mt-4 outline-none', className)}>{children}</div>;
}
