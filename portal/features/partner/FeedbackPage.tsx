import { useMemo, useState, type FormEvent } from 'react';
import { MessageSquarePlus, MessagesSquare, Star } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { SelectField, TextareaField } from '@/components/ui/FormField';
import { formatDate } from '@/lib/format';
import { FEEDBACK_STATUS_LABEL, feedbackStats } from '@/lib/feedback';
import { feedbackSchema, validate, type FieldErrors } from '@/lib/validation';
import type { ClientFeedback, FeedbackCategory } from '@/lib/types';
import { cn } from '@/lib/cn';
import { useAddFeedback, useClients, useFeedback, useServices } from './api';
import { ClientSelectField, QueryView, clientName } from './parts';

const CAT_LABEL: Record<FeedbackCategory, string> = { positive: 'Positive', suggestion: 'Suggestion', complaint: 'Complaint' };
const CAT_TONE = { positive: 'success', suggestion: 'info', complaint: 'danger' } as const;

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} aria-hidden className={cn('h-4 w-4', i <= rating ? 'fill-gold-500 text-gold-500' : 'text-navy-200')} />)}
    </span>
  );
}

export default function FeedbackPage() {
  const q = useFeedback();
  const [adding, setAdding] = useState(false);
  const stats = useMemo(() => feedbackStats(q.data ?? []), [q.data]);
  const loaded = !!q.data;

  return (
    <>
      <PageHeader title="Client Feedback" description="Record what your clients say about Shree Digitax services. Complaints and suggestions are visible to the Shree Digitax team, who will respond."
        actions={<Button variant="gold" icon={<MessageSquarePlus className="h-4 w-4" aria-hidden />} onClick={() => setAdding(true)}>Add feedback</Button>} />

      <section aria-label="Feedback summary" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Feedback received" loading={q.isPending} value={String(stats.count)} icon={<MessagesSquare className="h-4 w-4" />} />
        <StatCard label="Average rating" loading={q.isPending} value={stats.average === null ? 'No ratings yet' : `${stats.average} / 5`} icon={<Star className="h-4 w-4" />} />
        <StatCard label="Complaints" loading={q.isPending} value={String(stats.complaint)} tone={loaded && stats.complaint > 0 ? 'danger' : 'default'} />
        <StatCard label="Awaiting response" loading={q.isPending} value={String(stats.awaitingResponse)} hint="From Shree Digitax" />
      </section>

      <QueryView query={q} label="feedback" isEmpty={(d) => d.length === 0}
        empty={<Card><EmptyState icon={<MessagesSquare className="h-6 w-6" aria-hidden />} title="No feedback yet" description="After a client has used a service, record their rating and comments here."
          action={<Button variant="gold" onClick={() => setAdding(true)}>Add feedback</Button>} /></Card>}>
        {(rows) => (
          <ul className="space-y-3" aria-label="Client feedback">
            {rows.map((f) => <FeedbackCard key={f.id} f={f} />)}
          </ul>
        )}
      </QueryView>

      <AddModal open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

function FeedbackCard({ f }: { f: ClientFeedback }) {
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{clientName(f.client)}</p>
          <p className="text-sm text-ink-muted">{f.service?.name ?? 'General'} · {formatDate(f.created_at)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Stars rating={f.rating} />
          <Badge tone={CAT_TONE[f.category]}>{CAT_LABEL[f.category]}</Badge>
          <Badge tone={f.status === 'resolved' ? 'success' : f.status === 'pending_response' ? 'warning' : 'neutral'}>{FEEDBACK_STATUS_LABEL[f.status]}</Badge>
        </div>
      </div>
      {f.comment && <p className="mt-2 whitespace-pre-wrap text-sm text-ink-soft">{f.comment}</p>}
      {f.admin_response && (
        <div className="mt-3 rounded-lg bg-navy-50 p-3 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Response from Shree Digitax{f.responded_at ? ` · ${formatDate(f.responded_at)}` : ''}</p>
          <p className="mt-1 whitespace-pre-wrap">{f.admin_response}</p>
        </div>
      )}
    </li>
  );
}

function AddModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const add = useAddFeedback();
  return (
    <Modal open={open} onClose={onClose} title="Add client feedback" dismissible={!add.isPending}
      footer={<><Button variant="secondary" onClick={onClose} disabled={add.isPending}>Cancel</Button><Button type="submit" form="fb-add" loading={add.isPending}>Save feedback</Button></>}>
      {open && <AddForm mutation={add} onDone={onClose} />}
    </Modal>
  );
}

function AddForm({ mutation, onDone }: { mutation: ReturnType<typeof useAddFeedback>; onDone: () => void }) {
  const clients = useClients();
  const services = useServices();
  const [v, setV] = useState({ client_id: '', service_id: '', rating: 0, category: '', comment: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = validate(feedbackSchema, { client_id: v.client_id, rating: v.rating || undefined, category: v.category, comment: v.comment });
    if (r.errors) { setErrors(r.errors); return; }
    setErrors({});
    mutation.mutate({ client: r.data.client_id, service: v.service_id || null, rating: r.data.rating, comment: r.data.comment, category: r.data.category || null }, { onSuccess: onDone });
  };
  return (
    <form id="fb-add" onSubmit={submit} noValidate className="space-y-4">
      {clients.isError && <p role="alert" className="text-sm text-danger-700">Your clients could not be loaded. Close this window and try again.</p>}
      <ClientSelectField clients={clients.data ?? []} value={v.client_id} onChange={(id) => setV((s) => ({ ...s, client_id: id }))} error={errors.client_id} loading={clients.isPending} />
      <SelectField label="Service" value={v.service_id} onChange={(e) => setV((s) => ({ ...s, service_id: e.target.value }))} hint="Optional.">
        <option value="">General / not service-specific</option>
        {(services.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </SelectField>
      <fieldset aria-describedby={errors.rating ? 'fb-rating-err' : undefined}>
        <legend className="mb-1.5 text-sm font-semibold">Rating <span className="text-danger-600" aria-hidden>*</span><span className="sr-only"> (required)</span></legend>
        <div className="flex gap-1" role="radiogroup" aria-label="Rating from 1 to 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer">
              <input type="radio" name="rating" value={n} checked={v.rating === n} onChange={() => setV((s) => ({ ...s, rating: n }))} className="peer sr-only" aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} />
              <span className="grid h-11 w-11 place-items-center rounded-lg peer-focus-visible:ring-2 peer-focus-visible:ring-navy-900">
                <Star aria-hidden className={cn('h-7 w-7', n <= v.rating ? 'fill-gold-500 text-gold-500' : 'text-navy-200')} />
              </span>
            </label>
          ))}
        </div>
        {errors.rating && <p id="fb-rating-err" role="alert" className="mt-1 text-sm font-medium text-danger-700">{errors.rating}</p>}
      </fieldset>
      <SelectField label="Type" value={v.category} onChange={(e) => setV((s) => ({ ...s, category: e.target.value }))} error={errors.category} hint="Optional. Ratings of 1 or 2 are always recorded as complaints.">
        <option value="">Choose automatically</option>
        <option value="positive">Positive</option><option value="suggestion">Suggestion</option><option value="complaint">Complaint</option>
      </SelectField>
      <TextareaField label="Comment" value={v.comment} onChange={(e) => setV((s) => ({ ...s, comment: e.target.value }))} error={errors.comment} rows={4} maxLength={2000} hint="Optional." />
    </form>
  );
}
