import { cn } from '@/lib/cn';

export function BrandMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-900 font-serif text-lg font-semibold text-gold-400 ring-1 ring-gold-500/60', className)}>
      SD
    </span>
  );
}
export function Brand({ light, sub = 'Partner Network', compact }: { light?: boolean; sub?: string; compact?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <BrandMark className={light ? 'bg-white/10' : undefined} />
      {!compact && (
        <span className="leading-tight">
          <span className={cn('block font-serif text-base font-semibold', light ? 'text-white' : 'text-ink')}>Shree Digitax</span>
          <span className={cn('block text-xs', light ? 'text-gold-300' : 'text-ink-muted')}>{sub}</span>
        </span>
      )}
    </span>
  );
}
