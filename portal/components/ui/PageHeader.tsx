import { useEffect, type ReactNode } from 'react';
export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  useEffect(() => { document.title = `${title} · Shree Digitax Partners`; }, [title]);
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-gold-700">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold sm:text-3xl" tabIndex={-1} id="page-title">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-muted sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
