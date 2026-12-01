import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { Tone } from '@/lib/constants';

const tones: Record<Tone, string> = {
  neutral: 'bg-navy-50 text-navy-800 ring-navy-200',
  navy: 'bg-navy-900 text-white ring-navy-900',
  gold: 'bg-gold-100 text-gold-800 ring-gold-300',
  success: 'bg-success-50 text-success-700 ring-success-600/30',
  warning: 'bg-warning-50 text-warning-700 ring-warning-600/30',
  danger: 'bg-danger-50 text-danger-700 ring-danger-600/30',
  info: 'bg-info-50 text-info-700 ring-info-600/30',
};
export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', tones[tone], className)}>{children}</span>;
}
/** Status text is always shown as words (never colour alone). */
export function StatusPill({ label, tone, dot = true }: { label: string; tone: Tone; dot?: boolean }) {
  return (
    <Badge tone={tone}>
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {label}
    </Badge>
  );
}
