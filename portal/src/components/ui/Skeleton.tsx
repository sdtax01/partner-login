import { cn } from '@/lib/cn';
/** Decorative placeholder. Parents should set aria-busy and provide a visible/sr-only loading label. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton h-4 w-full', className)} />;
}
