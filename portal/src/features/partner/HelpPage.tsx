import { useState, type FormEvent } from 'react';
import { Mail, MessageCircle, Megaphone, Phone, LifeBuoy } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { TextField, TextareaField } from '@/components/ui/FormField';
import { COMPANY } from '@/lib/constants';
import { formatDate, formatDateTime } from '@/lib/format';
import { companyWaLink } from '@/lib/whatsapp';
import { supportSchema, validate, type FieldErrors } from '@/lib/validation';
import type { SupportRequest } from '@/lib/types';
import { useAnnouncements, useCreateSupport, useSupportRequests } from './api';
import { QueryView } from './parts';

const STATUS: Record<SupportRequest['status'], { label: string; tone: 'warning' | 'info' | 'success' }> = {
  open: { label: 'Open', tone: 'warning' }, in_progress: { label: 'In progress', tone: 'info' }, closed: { label: 'Closed', tone: 'success' },
};

export default function HelpPage() {
  const ann = useAnnouncements();
  const reqs = useSupportRequests();
  return (
    <>
      <PageHeader title="Help and Support" description="Reach the Shree Digitax team, send a support request, and read announcements." />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <a href={`tel:+${COMPANY.phoneDigits}`} className="card flex min-h-[64px] items-center gap-3 p-4 hover:bg-navy-50"><Phone className="h-5 w-5 text-navy-700" aria-hidden /><span><span className="block text-xs font-semibold uppercase text-ink-muted">Call</span>{COMPANY.phoneDisplay}</span></a>
        <a href={companyWaLink()} target="_blank" rel="noopener noreferrer" className="card flex min-h-[64px] items-center gap-3 p-4 hover:bg-navy-50"><MessageCircle className="h-5 w-5 text-navy-700" aria-hidden /><span><span className="block text-xs font-semibold uppercase text-ink-muted">WhatsApp us</span>{COMPANY.phoneDisplay}<span className="sr-only"> (opens in a new tab)</span></span></a>
        <a href={`mailto:${COMPANY.email}`} className="card flex min-h-[64px] items-center gap-3 p-4 hover:bg-navy-50"><Mail className="h-5 w-5 text-navy-700" aria-hidden /><span className="min-w-0"><span className="block text-xs font-semibold uppercase text-ink-muted">Email</span><span className="break-all">{COMPANY.email}</span></span></a>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Send a support request" description="We reply here and notify you." />
          <SupportForm />
        </Card>
        <Card>
          <CardHeader title="Your requests" />
          <div className="p-5 pt-3">
            <QueryView query={reqs} label="support requests" skeletonRows={2}
              isEmpty={(d) => d.length === 0} empty={<EmptyState icon={<LifeBuoy className="h-6 w-6" aria-hidden />} title="No requests yet" description="Requests you send will be tracked here." className="py-6" />}>
              {(rows) => (
                <ul className="space-y-3" aria-label="Support requests">
                  {rows.map((r) => (
                    <li key={r.id} className="rounded-xl border border-line p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2"><p className="font-semibold">{r.subject}</p><Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge></div>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-ink-soft">{r.message}</p>
                      <p className="mt-1 text-xs text-ink-muted">Sent {formatDateTime(r.created_at)}</p>
                      {r.admin_reply && <div className="mt-2 rounded-lg bg-navy-50 p-2 text-sm"><p className="text-xs font-semibold uppercase text-ink-muted">Reply from Shree Digitax{r.replied_at ? ` · ${formatDate(r.replied_at)}` : ''}</p><p className="whitespace-pre-wrap">{r.admin_reply}</p></div>}
                    </li>
                  ))}
                </ul>
              )}
            </QueryView>
          </div>
        </Card>
      </div>

      <section aria-labelledby="h-ann" className="mt-8">
        <h2 id="h-ann" className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Announcements</h2>
        <QueryView query={ann} label="announcements" skeletonRows={2}
          isEmpty={(d) => d.length === 0} empty={<Card><EmptyState icon={<Megaphone className="h-6 w-6" aria-hidden />} title="No announcements" description="News from Shree Digitax will appear here." className="py-8" /></Card>}>
          {(rows) => (
            <ul className="space-y-3">
              {rows.map((a) => <li key={a.id} className="card p-4"><p className="font-semibold">{a.title}</p><p className="mt-1 whitespace-pre-wrap text-sm text-ink-soft">{a.body}</p><p className="mt-1 text-xs text-ink-muted">{formatDate(a.created_at)}</p></li>)}
            </ul>
          )}
        </QueryView>
      </section>
    </>
  );
}

function SupportForm() {
  const create = useCreateSupport();
  const [v, setV] = useState({ subject: '', message: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = validate(supportSchema, v);
    if (r.errors) { setErrors(r.errors); return; }
    setErrors({});
    create.mutate(r.data, { onSuccess: () => setV({ subject: '', message: '' }) });
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4 p-5 pt-3">
      <TextField label="Subject" value={v.subject} onChange={(e) => setV((s) => ({ ...s, subject: e.target.value }))} error={errors.subject} required maxLength={200} />
      <TextareaField label="Message" value={v.message} onChange={(e) => setV((s) => ({ ...s, message: e.target.value }))} error={errors.message} required rows={5} maxLength={4000} />
      <Button type="submit" loading={create.isPending}>Send request</Button>
    </form>
  );
}
