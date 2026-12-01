import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CalendarPlus, Check, MessageCircleMore, Phone, X } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Tabs, TabPanel } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Input, SelectField, TextField, TextareaField, FormField } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import { buttonLinkClass } from '@/components/ui/buttonLink';
import { CLIENT_STATUS_LABEL, FOLLOWUP_KIND_LABEL, OUTCOMES, OUTCOME_LABEL } from '@/lib/constants';
import { formatDateTime, formatRelative, isoToIstInput, istInputToIso, normMobile } from '@/lib/format';
import { bucketFollowUps, isNotInFuture } from '@/lib/followups';
import { completeFollowUpSchema, followUpSchema, rescheduleSchema, validate, type FieldErrors } from '@/lib/validation';
import type { Client, FollowUpTask } from '@/lib/types';
import { useNow } from '@/hooks/useNow';
import { useCancelFollowUp, useClients, useCompleteFollowUp, useCreateFollowUp, useFollowUps, useRescheduleFollowUp } from './api';
import { ClientSelectField, QueryView, clientName } from './parts';

const IST_NOTE = 'Times are in India Standard Time (IST).';
const inOneHour = () => isoToIstInput(new Date(Date.now() + 3_600_000));
const PAST_MSG = 'Choose a time in the future.';

export default function FollowUpsPage() {
  const q = useFollowUps();
  const now = useNow();
  const [picked, setPicked] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [completing, setCompleting] = useState<FollowUpTask | null>(null);
  const [rescheduling, setRescheduling] = useState<FollowUpTask | null>(null);
  const [cancelling, setCancelling] = useState<FollowUpTask | null>(null);
  const cancel = useCancelFollowUp();

  const b = useMemo(() => bucketFollowUps(q.data ?? [], now), [q.data, now]);
  const tab = picked ?? (b.overdue.length ? 'overdue' : b.today.length ? 'today' : 'upcoming');
  const lists = { overdue: b.overdue, today: b.today, upcoming: b.upcoming, closed: b.closed };
  const empties: Record<string, [string, string]> = {
    overdue: ['Nothing is overdue', 'You are on top of your follow-ups.'],
    today: ['Nothing else due today', 'Follow-ups due later today will show here.'],
    upcoming: ['No upcoming follow-ups', 'Schedule a call or meeting to keep your clients warm.'],
    closed: ['No completed follow-ups yet', 'Completed and cancelled follow-ups are kept here as a record.'],
  };
  const list = lists[tab as keyof typeof lists] ?? [];

  return (
    <>
      <PageHeader title="Follow-up Centre" description="Every call and meeting you have planned with your clients, in one place. Completing a follow-up records the outcome on the client."
        actions={<Button variant="gold" icon={<CalendarPlus className="h-4 w-4" aria-hidden />} onClick={() => setCreating(true)}>Schedule follow-up</Button>} />

      <Tabs label="Follow-up groups" value={tab} onChange={setPicked} tabs={[
        { id: 'overdue', label: 'Overdue', count: q.data ? b.overdue.length : undefined },
        { id: 'today', label: 'Today', count: q.data ? b.today.length : undefined },
        { id: 'upcoming', label: 'Upcoming', count: q.data ? b.upcoming.length : undefined },
        { id: 'closed', label: 'Completed', count: q.data ? b.closed.length : undefined },
      ]} />
      <TabPanel label={`${tab} follow-ups`}>
        <QueryView query={q} label="follow-ups" isEmpty={() => list.length === 0}
          empty={<Card><EmptyState icon={<CalendarClock className="h-6 w-6" aria-hidden />} title={empties[tab]![0]} description={empties[tab]![1]}
            action={tab !== 'closed' ? <Button variant="gold" onClick={() => setCreating(true)}>Schedule follow-up</Button> : undefined} /></Card>}>
          {() => (
            <ul className="space-y-3" aria-label={`${tab} follow-ups`}>
              {list.map((t) => <TaskCard key={t.id} task={t} now={now} onComplete={setCompleting} onReschedule={setRescheduling} onCancel={setCancelling} />)}
            </ul>
          )}
        </QueryView>
      </TabPanel>

      <CreateModal open={creating} onClose={() => setCreating(false)} />
      <CompleteModal task={completing} onClose={() => setCompleting(null)} />
      <RescheduleModal task={rescheduling} onClose={() => setRescheduling(null)} />
      <ConfirmDialog open={!!cancelling} title="Cancel this follow-up?" danger loading={cancel.isPending} confirmLabel="Cancel follow-up" cancelLabel="Keep it"
        message={cancelling ? `${clientName(cancelling.client)} will no longer be reminded about "${cancelling.title || FOLLOWUP_KIND_LABEL[cancelling.kind]}".` : undefined}
        onCancel={() => setCancelling(null)} onConfirm={() => cancelling && cancel.mutate(cancelling.id, { onSuccess: () => setCancelling(null) })} />
    </>
  );
}

function TaskCard({ task: t, now, onComplete, onReschedule, onCancel }: { task: FollowUpTask; now: Date; onComplete: (t: FollowUpTask) => void; onReschedule: (t: FollowUpTask) => void; onCancel: (t: FollowUpTask) => void }) {
  const open = t.status === 'pending';
  const overdue = open && new Date(t.due_at).getTime() < now.getTime();
  const tel = normMobile(t.client?.mobile);
  const name = t.client?.contact_person ?? 'Client';
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-ink">
            {t.client ? <Link to={`/partner/clients/${t.client_id}`} className="underline-offset-2 hover:underline">{name}</Link> : name}
            {t.client?.business_name && <span className="font-normal text-ink-muted"> · {t.client.business_name}</span>}
          </p>
          <p className="mt-0.5 text-sm text-ink-soft">{t.title || FOLLOWUP_KIND_LABEL[t.kind]}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral">{FOLLOWUP_KIND_LABEL[t.kind]}</Badge>
          {overdue && <Badge tone="danger">Overdue</Badge>}
          {t.status === 'done' && <Badge tone="success">Completed</Badge>}
          {t.status === 'cancelled' && <Badge tone="neutral">Cancelled</Badge>}
          {t.source !== 'manual' && <Badge tone="info">Auto-created</Badge>}
        </div>
      </div>
      <p className="tabular mt-2 text-sm text-ink-soft">
        {open ? 'Due' : 'Was due'} {formatDateTime(t.due_at)}
        {open && <span className="text-ink-muted"> ({formatRelative(t.due_at)})</span>}
      </p>
      {t.status === 'done' && (
        <p className="mt-1 text-sm text-ink-soft">
          Completed {formatDateTime(t.completed_at)}{t.outcome ? <> · Outcome: <strong>{OUTCOME_LABEL[t.outcome] ?? t.outcome}</strong></> : null}
        </p>
      )}
      {t.notes && <p className="mt-1 whitespace-pre-wrap text-sm text-ink-soft">{t.notes}</p>}
      {open && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" icon={<Check className="h-4 w-4" aria-hidden />} onClick={() => onComplete(t)} aria-label={`Complete follow-up with ${name}`}>Complete</Button>
          <Button size="sm" variant="secondary" icon={<CalendarClock className="h-4 w-4" aria-hidden />} onClick={() => onReschedule(t)} aria-label={`Reschedule follow-up with ${name}`}>Reschedule</Button>
          {tel && <a href={`tel:+91${tel}`} className={buttonLinkClass('secondary', 'sm', 'gap-1.5')} aria-label={`Call ${name}`}><Phone className="h-4 w-4" aria-hidden /> Call</a>}
          <Link to="/partner/whatsapp" className={buttonLinkClass('ghost', 'sm', 'gap-1.5 shadow-none')}><MessageCircleMore className="h-4 w-4" aria-hidden /> WhatsApp reminders</Link>
          <Button size="sm" variant="ghost" icon={<X className="h-4 w-4" aria-hidden />} onClick={() => onCancel(t)} aria-label={`Cancel follow-up with ${name}`}>Cancel</Button>
        </div>
      )}
    </li>
  );
}

function CreateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const clients = useClients();
  const create = useCreateFollowUp();
  return (
    <Modal open={open} onClose={onClose} title="Schedule a follow-up" description={IST_NOTE} dismissible={!create.isPending}
      footer={<><Button variant="secondary" onClick={onClose} disabled={create.isPending}>Cancel</Button><Button type="submit" form="fu-create" loading={create.isPending}>Schedule</Button></>}>
      {open && <CreateForm clients={clients.data ?? []} loading={clients.isPending} loadError={clients.isError} onDone={onClose} busy={create} />}
    </Modal>
  );
}

function CreateForm({ clients, loading, loadError, onDone, busy }: { clients: Client[]; loading: boolean; loadError: boolean; onDone: () => void; busy: ReturnType<typeof useCreateFollowUp> }) {
  const [v, setV] = useState({ client_id: '', kind: 'call', title: '', due_local: inOneHour(), notes: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = validate(followUpSchema, v);
    if (r.errors) { setErrors(r.errors); return; }
    if (isNotInFuture(r.data.due_local, new Date())) { setErrors({ due_local: PAST_MSG }); return; }
    setErrors({});
    busy.mutate({ client_id: r.data.client_id, kind: r.data.kind, title: r.data.title || null, due_at: istInputToIso(r.data.due_local), notes: r.data.notes || null }, { onSuccess: onDone });
  };
  return (
    <form id="fu-create" onSubmit={submit} noValidate className="space-y-4">
      {loadError && <p role="alert" className="text-sm text-danger-700">Your clients could not be loaded. Close this window and try again.</p>}
      <ClientSelectField clients={clients} value={v.client_id} onChange={(id) => setV((s) => ({ ...s, client_id: id }))} error={errors.client_id} loading={loading} />
      {!loading && clients.length === 0 && <p className="text-sm text-ink-muted">You have no clients yet. <Link className="font-semibold underline" to="/partner/clients?new=1">Add a lead</Link> first.</p>}
      <SelectField label="Type" value={v.kind} onChange={set('kind')} required><option value="call">Call</option><option value="meeting">Meeting</option></SelectField>
      <TextField label="Title" value={v.title} onChange={set('title')} error={errors.title} maxLength={120} placeholder="For example: Discuss GST registration" hint="Optional." />
      <TextField label="Date and time" type="datetime-local" value={v.due_local} onChange={set('due_local')} error={errors.due_local} required hint={IST_NOTE} />
      <TextareaField label="Notes" value={v.notes} onChange={set('notes')} error={errors.notes} rows={3} maxLength={1000} hint="Optional." />
    </form>
  );
}

function CompleteModal({ task, onClose }: { task: FollowUpTask | null; onClose: () => void }) {
  const complete = useCompleteFollowUp();
  return (
    <Modal open={!!task} onClose={onClose} title="Complete follow-up" description={task ? `${clientName(task.client)} · ${task.title || FOLLOWUP_KIND_LABEL[task.kind]}` : undefined} dismissible={!complete.isPending}
      footer={<><Button variant="secondary" onClick={onClose} disabled={complete.isPending}>Cancel</Button><Button type="submit" form="fu-complete" loading={complete.isPending}>Mark completed</Button></>}>
      {task && <CompleteForm key={task.id} task={task} mutation={complete} onDone={onClose} />}
    </Modal>
  );
}

function CompleteForm({ task, mutation, onDone }: { task: FollowUpTask; mutation: ReturnType<typeof useCompleteFollowUp>; onDone: () => void }) {
  const toast = useToast();
  const clients = useClients();
  const [v, setV] = useState({ outcome: '', notes: '', next_local: '' });
  const [next, setNext] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = validate(completeFollowUpSchema, { ...v, next_local: next ? v.next_local : '' });
    if (r.errors) { setErrors(r.errors); return; }
    if (next && !r.data.next_local) { setErrors({ next_local: 'Choose a date and time for the next follow-up' }); return; }
    if (next && isNotInFuture(r.data.next_local, new Date())) { setErrors({ next_local: PAST_MSG }); return; }
    setErrors({});
    const before = clients.data?.find((c) => c.id === task.client_id)?.status;
    mutation.mutate({ task: task.id, outcome: r.data.outcome as (typeof OUTCOMES)[number], notes: r.data.notes, nextDue: next ? istInputToIso(r.data.next_local) : null }, {
      onSuccess: (res) => {
        if (before && res.client_status !== before) toast.info(`Client stage is now ${CLIENT_STATUS_LABEL[res.client_status]}.`);
        if (res.next_task_id) toast.info('Your next follow-up has been scheduled.');
        onDone();
      },
    });
  };
  return (
    <form id="fu-complete" onSubmit={submit} noValidate className="space-y-4">
      <SelectField label="What was the outcome?" value={v.outcome} onChange={(e) => setV((s) => ({ ...s, outcome: e.target.value }))} error={errors.outcome} required data-autofocus>
        <option value="">Choose an outcome…</option>
        {OUTCOMES.map((o) => <option key={o} value={o}>{OUTCOME_LABEL[o]}</option>)}
      </SelectField>
      <TextareaField label="Notes" value={v.notes} onChange={(e) => setV((s) => ({ ...s, notes: e.target.value }))} error={errors.notes} rows={3} maxLength={1000} hint="Saved to the client's activity history. Optional." />
      <div>
        <label className="flex min-h-[44px] items-center gap-3 text-sm font-semibold">
          <input type="checkbox" className="h-5 w-5 rounded border-line accent-navy-900" checked={next} onChange={(e) => setNext(e.target.checked)} />
          Schedule the next follow-up
        </label>
        {next && <TextField label="Next follow-up" type="datetime-local" value={v.next_local} onChange={(e) => setV((s) => ({ ...s, next_local: e.target.value }))} error={errors.next_local} required hint={IST_NOTE} />}
      </div>
      <p className="text-xs text-ink-muted">Some outcomes move the client to the next stage automatically. You will be told if that happens.</p>
    </form>
  );
}

function RescheduleModal({ task, onClose }: { task: FollowUpTask | null; onClose: () => void }) {
  const resched = useRescheduleFollowUp();
  return (
    <Modal open={!!task} onClose={onClose} size="sm" title="Reschedule follow-up" description={task ? clientName(task.client) : undefined} dismissible={!resched.isPending}
      footer={<><Button variant="secondary" onClick={onClose} disabled={resched.isPending}>Cancel</Button><Button type="submit" form="fu-resched" loading={resched.isPending}>Save new time</Button></>}>
      {task && <RescheduleForm key={task.id} task={task} mutation={resched} onDone={onClose} />}
    </Modal>
  );
}

function RescheduleForm({ task, mutation, onDone }: { task: FollowUpTask; mutation: ReturnType<typeof useRescheduleFollowUp>; onDone: () => void }) {
  const [local, setLocal] = useState(() => isoToIstInput(task.due_at));
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = validate(rescheduleSchema, { due_local: local });
    if (r.errors) { setError(r.errors.due_local ?? 'Enter a valid date and time'); return; }
    if (isNotInFuture(r.data.due_local, new Date())) { setError(PAST_MSG); return; }
    setError(null);
    mutation.mutate({ id: task.id, due_at: istInputToIso(r.data.due_local) }, { onSuccess: onDone });
  };
  return (
    <form id="fu-resched" onSubmit={submit} noValidate>
      <FormField label="New date and time" error={error} hint={IST_NOTE} required>
        {(p) => <Input {...p} type="datetime-local" value={local} onChange={(e) => setLocal(e.target.value)} invalid={!!error} data-autofocus />}
      </FormField>
    </form>
  );
}
