import { useId } from 'react';
import { Input } from './FormField';

export interface DateRangeValue { from: string; to: string }

/** Two native date inputs with validation (from <= to). Values are 'YYYY-MM-DD'. */
export function DateRange({ value, onChange, error, label = 'Date range', max }: { value: DateRangeValue; onChange: (v: DateRangeValue) => void; error?: string | null; label?: string; max?: string }) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <label htmlFor={`${id}-from`} className="sr-only">From date</label>
          <Input id={`${id}-from`} type="date" value={value.from} max={value.to || max} onChange={(e) => onChange({ ...value, from: e.target.value })} aria-describedby={error ? errId : undefined} invalid={!!error} />
        </div>
        <span aria-hidden className="text-ink-muted">to</span>
        <div>
          <label htmlFor={`${id}-to`} className="sr-only">To date</label>
          <Input id={`${id}-to`} type="date" value={value.to} min={value.from} max={max} onChange={(e) => onChange({ ...value, to: e.target.value })} aria-describedby={error ? errId : undefined} invalid={!!error} />
        </div>
      </div>
      {error && <p id={errId} role="alert" className="mt-1 text-sm font-medium text-danger-700">{error}</p>}
    </fieldset>
  );
}

export function validateRange(v: DateRangeValue): string | null {
  if (!v.from || !v.to) return 'Choose both a start and an end date.';
  if (v.from > v.to) return 'The start date must be on or before the end date.';
  return null;
}
