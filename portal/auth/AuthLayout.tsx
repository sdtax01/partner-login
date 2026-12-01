import type { ReactNode } from 'react';
import { Brand } from '@/components/Brand';
import { TAGLINE } from '@/lib/constants';

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col lg:justify-between" aria-hidden>
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border border-gold-500/30" />
        <div className="absolute -right-10 -top-10 h-60 w-60 rounded-full border border-gold-500/20" />
        <div className="absolute -bottom-40 -left-24 h-[28rem] w-[28rem] rounded-full bg-navy-800/70" />
        <Brand light />
        <div className="relative max-w-md">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-gold-400">Partner Network</p>
          <p className="font-serif text-4xl font-semibold leading-tight">Together for Your Clients&rsquo; Growth.</p>
          <p className="mt-4 text-navy-200">{TAGLINE.split('–')[1]?.trim()}</p>
        </div>
        <p className="relative text-xs text-navy-300">Shree Digitax Solutions · Taxation, accounting &amp; compliance</p>
      </aside>
      <main id="main" className="flex items-center justify-center bg-canvas px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><Brand /></div>
          <h1 className="text-3xl font-semibold">{title}</h1>
          {subtitle && <p className="mt-2 text-ink-soft">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 text-sm text-ink-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
