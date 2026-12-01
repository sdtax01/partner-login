import { cn } from '@/lib/cn';
import type { ButtonSize, ButtonVariant } from './Button';

const v: Record<ButtonVariant, string> = {
  primary: 'bg-navy-900 text-white hover:bg-navy-800',
  gold: 'bg-gold-500 text-navy-950 hover:bg-gold-400',
  secondary: 'bg-white text-navy-900 border border-navy-200 hover:bg-navy-50',
  ghost: 'text-navy-800 hover:bg-navy-50',
  danger: 'bg-danger-600 text-white hover:bg-danger-700',
};
const s: Record<ButtonSize, string> = { sm: 'min-h-[36px] max-md:min-h-[44px] px-3 text-sm', md: 'min-h-[44px] px-4 text-sm', lg: 'min-h-[48px] px-6 text-base' };

/** Class string so <Link> / <a> can look exactly like <Button>. */
export const buttonLinkClass = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md', extra?: string) =>
  cn('inline-flex items-center justify-center gap-2 rounded-lg font-semibold shadow-sm transition-colors', v[variant], s[size], extra);
