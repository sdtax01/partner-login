import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface FieldControlProps { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean; 'aria-required'?: boolean }

/** Label + hint + inline error wired with aria-describedby. Children is a render-prop receiving the control's a11y props. */
export function FormField({ label, error, hint, required, className, children }: {
  label: ReactNode; error?: string | null; hint?: ReactNode; required?: boolean; className?: string; children: (p: FieldControlProps) => ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errId = `${id}-err`;
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">
        {label}
        {required && <span className="ml-0.5 text-danger-600" aria-hidden>*</span>}
        {required && <span className="sr-only"> (required)</span>}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined, 'aria-required': required || undefined })}
      {hint && <p id={hintId} className="mt-1 text-xs text-ink-muted">{hint}</p>}
      {error && <p id={errId} role="alert" className="mt-1 text-sm font-medium text-danger-700">{error}</p>}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function Input({ className, invalid, ...rest }, ref) {
  return <input ref={ref} className={cn('input-base', invalid && 'input-invalid', className)} {...rest} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(function Textarea({ className, invalid, rows = 4, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} className={cn('input-base min-h-[96px] resize-y', invalid && 'input-invalid', className)} {...rest} />;
});
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(function Select({ className, invalid, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cn('input-base appearance-none bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat pr-9', invalid && 'input-invalid', className)}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='%235B6678'%3E%3Cpath d='M5.5 7.5 10 12l4.5-4.5'  stroke='%235B6678' stroke-width='2' fill='none' stroke-linecap='round'/%3E%3C/svg%3E\")" }} {...rest}>
      {children}
    </select>
  );
});

type Shared = { label: ReactNode; error?: string | null; hint?: ReactNode; required?: boolean; wrapperClassName?: string };
export const TextField = forwardRef<HTMLInputElement, Shared & InputHTMLAttributes<HTMLInputElement>>(function TextField({ label, error, hint, required, wrapperClassName, ...rest }, ref) {
  return <FormField label={label} error={error} hint={hint} required={required} className={wrapperClassName}>{(p) => <Input ref={ref} invalid={!!error} required={required} {...p} {...rest} />}</FormField>;
});
export const TextareaField = forwardRef<HTMLTextAreaElement, Shared & TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextareaField({ label, error, hint, required, wrapperClassName, ...rest }, ref) {
  return <FormField label={label} error={error} hint={hint} required={required} className={wrapperClassName}>{(p) => <Textarea ref={ref} invalid={!!error} required={required} {...p} {...rest} />}</FormField>;
});
export const SelectField = forwardRef<HTMLSelectElement, Shared & SelectHTMLAttributes<HTMLSelectElement>>(function SelectField({ label, error, hint, required, wrapperClassName, children, ...rest }, ref) {
  return <FormField label={label} error={error} hint={hint} required={required} className={wrapperClassName}>{(p) => <Select ref={ref} invalid={!!error} required={required} {...p} {...rest}>{children}</Select>}</FormField>;
});
