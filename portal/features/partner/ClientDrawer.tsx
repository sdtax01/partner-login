import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Lock, MessageCircle, Pencil, ShieldCheck, Star } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge, StatusPill } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorBanner } from '@/components/ui/EmptyState';
import { Select, SelectField, TextField, TextareaField } from '@/components/ui/FormField';
import { ACTIVITY_LABEL, CLIENT_STATUS_LABEL, CLIENT_STATUS_TONE, LEAD_SOURCES } from '@/lib/constants';
import { formatDate, formatDateTime, formatInr, formatMobile } from '@/lib/format';
import { allowedTargets, isAdminOnlyStatus } from '@/lib/kanban';
import { clientEditSchema, noteSchema, validate, type FieldErrors } from '@/lib/validation';
import { select, supabase } from '@/lib/api';
import type { Client, ClientStatus, OwnershipHistory } from '@/lib/types';
import { useActivities, useAddActivity, useFeedback, useServices, useUpdateClient, useWhatsAppConsent, useMoveClient } from './api';
import { usePartner } from './PartnerContext';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errors';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid grid-cols-[8.5rem_1fr] gap-2 py-1.5 text-sm"><dt className="text-ink-muted">{label}</dt><dd className="min-w-0 break-words">{children || <span className="text-ink-muted">—</span>}</dd></div>;
}

export function ClientDrawer({ clientId, clients, loading, onClose }: { clientId: string | null; clients: Client[] | undefined; loading: boolean; onClose: () => void }) {
  const client = clients?.find((c) => c.id === clientId) ?? null;
  return (
    <Modal open={!!clientId} onClose={onClose} variant="drawer" title={client?.contact_person ?? 'Client'} description={client?.business_name ?? undefined}>
      {loading ? <div aria-busy="true" className="space-y-3"><Skeleton className="h-6" /><Skeleton className="h-32" /><span role="status" className="sr-only">Loading client</span></div>
        : !client ? <EmptyState title="Client not found" description="This client does not exist in your list, or you no longer have access to it." />
        : <ClientBody key={client.id} client={client} />}
    </Modal>
  );
}

function ClientBody({ client }: { client: Client }) {
  const partner = usePartner();
  const toast = useToast();
  const services = useServices();
  const consent = useWhatsAppConsent();
  const [editing, setEditing] = useState(false);
  const move = useMoveClient();
  const svc = services.data?.find((s) => s.id === client.service_id)?.name;
  const wa = consent.data?.[client.id];
  const locked = isAdminOnlyStatus(client.status);

  const owner = useQuery({
    queryKey: ['p', 'clients', 'owner', client.id],
    queryFn: () => select<OwnershipHistory[]>(supabase.from('client_ownership_history').select('*').eq('client_id', client.id).order('changed_at', { ascending: false }).limit(1)),
  });

  const changeStatus = (to: string) => {
    move.mutate({ id: client.id, status: to as ClientStatus }, { onSuccess: () => toast.success(`Moved to ${CLIENT_STATUS_LABEL[to as ClientStatus]}.`), onError: (e) => toast.error(errorMessage(e)) });
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="c-status">
        <h3 id="c-status" className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">Stage</h3>
        <div className="flex flex-wrap items-center gap-3">
          <StatusPill label={CLIENT_STATUS_LABEL[client.status]} tone={CLIENT_STATUS_TONE[client.status]} />
          {!locked && (
            <div className="flex items-center gap-2">
              <label htmlFor="move-to" className="text-sm font-medium">Move to</label>
              <Select id="move-to" className="!w-auto" value="" disabled={move.isPending} onChange={(e) => e.target.value && changeStatus(e.target.value)}>
                <option value="">Select stage…</option>
                {allowedTargets(client.status).map((s) => <option key={s} value={s}>{CLIENT_STATUS_LABEL[s]}</option>)}
              </Select>
            </div>
          )}
        </div>
        <p className="mt-2 flex items-start gap-2 text-sm text-ink-soft">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" aria-hidden />
          <span>Onboarding is approved by Shree Digitax. The stages <em>Onboarding Approved, Onboarded, Service In Progress</em> and <em>Service Completed</em> are read-only for partners.</span>
        </p>
      </section>

      <section aria-labelledby="c-details">
        <div className="mb-2 flex items-center justify-between">
          <h3 id="c-details" className="text-sm font-semibold uppercase tracking-wide text-ink-muted">Details</h3>
          {!editing && <Button size="sm" variant="secondary" icon={<Pencil className="h-4 w-4" aria-hidden />} onClick={() => setEditing(true)}>Edit</Button>}
        </div>
        {editing ? <EditForm client={client} onDone={() => setEditing(false)} /> : (
          <dl className="divide-y divide-line/60">
            <Row label="Contact">{client.contact_person}</Row>
            <Row label="Business">{client.business_name}</Row>
            <Row label="Mobile">{formatMobile(client.mobile)}</Row>
            <Row label="WhatsApp">{client.whatsapp ? formatMobile(client.whatsapp) : null}</Row>
            <Row label="Email">{client.email}</Row>
            <Row label="City">{client.city}</Row>
            <Row label="Category">{client.business_category}</Row>
            <Row label="Service">{svc}</Row>
            <Row label="Est. value">{client.est_value !== null ? formatInr(client.est_value) : null}</Row>
            <Row label="Lead source">{client.lead_source}</Row>
            <Row label="First contact">{formatDate(client.first_contact_date)}</Row>
            <Row label="Next follow-up">{client.next_follow_up_at ? formatDateTime(client.next_follow_up_at) : null}</Row>
            <Row label="Notes"><span className="whitespace-pre-wrap">{client.notes}</span></Row>
          </dl>
        )}
      </section>

      <section aria-labelledby="c-owner" className="rounded-xl border border-line bg-ivory p-4">
        <h3 id="c-owner" className="mb-1 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-muted"><ShieldCheck className="h-4 w-4" aria-hidden /> Ownership</h3>
        <p className="text-sm">Owned by <strong>you</strong> ({partner.partner_code}).{owner.data?.[0] ? <> Assigned on {formatDate(owner.data[0].changed_at)}.</> : null}</p>
        <p className="mt-1 text-xs text-ink-muted">Ownership is read-only and can only be changed by Shree Digitax.</p>
      </section>

      <section aria-labelledby="c-wa" className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="c-wa" className="mb-1 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-muted"><MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp consent</h3>
          {consent.isPending ? <Skeleton className="h-5 w-24" /> : <Badge tone={wa?.granted ? 'success' : wa ? 'danger' : 'neutral'}>{wa ? (wa.granted ? 'Consent given' : 'Consent withdrawn') : 'No consent recorded'}</Badge>}
        </div>
        <Link to="/partner/whatsapp" className="text-sm font-semibold text-navy-800 underline">Manage in WhatsApp Reminders</Link>
      </section>

      <FeedbackSummary clientId={client.id} />
      <Activity clientId={client.id} />
    </div>
  );
}

function EditForm({ client, onDone }: { client: Client; onDone: () => void }) {
  const services = useServices();
  const update = useUpdateClient();
  const [v, setV] = useState({
    contact_person: client.contact_person, business_name: client.business_name ?? '', whatsapp: client.whatsapp ?? '', email: client.email ?? '', city: client.city ?? '',
    business_category: client.business_category ?? '', service_id: client.service_id ?? '', est_value: client.est_value?.toString() ?? '', lead_source: client.lead_source ?? '', notes: client.notes ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = validate(clientEditSchema, v);
    if (r.errors) { setErrors(r.errors); return; }
    setErrors({});
    const d = r.data;
    update.mutate({ id: client.id, patch: {
      contact_person: d.contact_person, business_name: d.business_name || null, whatsapp: d.whatsapp || null, email: d.email || null, city: d.city || null,
      business_category: d.business_category || null, service_id: d.service_id || null, est_value: d.est_value ? Number(d.est_value) : null, lead_source: d.lead_source || null, notes: d.notes || null,
    } }, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <TextField label="Contact person" value={v.contact_person} onChange={set('contact_person')} error={errors.contact_person} required />
      <TextField label="Business name" value={v.business_name} onChange={set('business_name')} error={errors.business_name} />
      <TextField label="Mobile" value={formatMobile(client.mobile)} readOnly disabled hint="Only Shree Digitax can change the mobile number (it identifies the client). Contact support to request a change." />
      <TextField label="WhatsApp number" type="tel" value={v.whatsapp} onChange={set('whatsapp')} error={errors.whatsapp} />
      <TextField label="Email" type="email" value={v.email} onChange={set('email')} error={errors.email} />
      <TextField label="City" value={v.city} onChange={set('city')} error={errors.city} />
      <TextField label="Business category" value={v.business_category} onChange={set('business_category')} error={errors.business_category} />
      <SelectField label="Service of interest" value={v.service_id} onChange={set('service_id')}><option value="">Not decided yet</option>{services.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SelectField>
      <TextField label="Estimated value (₹)" inputMode="decimal" value={v.est_value} onChange={set('est_value')} error={errors.est_value} />
      <SelectField label="Lead source" value={v.lead_source} onChange={set('lead_source')}><option value="">Select…</option>{[...new Set([...(client.lead_source ? [client.lead_source] : []), ...LEAD_SOURCES])].map((s) => <option key={s}>{s}</option>)}</SelectField>
      <TextareaField label="Notes" value={v.notes} onChange={set('notes')} error={errors.notes} rows={3} />
      <div className="flex gap-2"><Button type="submit" loading={update.isPending}>Save changes</Button><Button variant="secondary" onClick={onDone} disabled={update.isPending}>Cancel</Button></div>
    </form>
  );
}

function FeedbackSummary({ clientId }: { clientId: string }) {
  const fb = useFeedback();
  const mine = fb.data?.filter((f) => f.client_id === clientId) ?? [];
  return (
    <section aria-labelledby="c-fb">
      <div className="mb-2 flex items-center justify-between"><h3 id="c-fb" className="text-sm font-semibold uppercase tracking-wide text-ink-muted">Client feedback</h3>
        <Link to={`/partner/feedback?client=${clientId}`} className="text-sm font-semibold text-navy-800 underline">Add feedback</Link></div>
      {fb.isPending ? <Skeleton className="h-12" /> : fb.isError ? <ErrorBanner error={fb.error} onRetry={() => void fb.refetch()} /> : mine.length === 0 ? <p className="text-sm text-ink-muted">No feedback recorded for this client yet.</p> : (
        <ul className="space-y-2">{mine.map((f) => (
          <li key={f.id} className="rounded-lg border border-line p-3 text-sm">
            <p className="flex items-center gap-1 font-semibold"><Star className="h-4 w-4 text-gold-600" aria-hidden /> {f.rating}/5 <span className="font-normal capitalize text-ink-muted">· {f.category}</span></p>
            {f.comment && <p className="mt-1 text-ink-soft">{f.comment}</p>}
            {f.admin_response && <p className="mt-2 rounded bg-ivory p-2"><strong>Shree Digitax:</strong> {f.admin_response}</p>}
          </li>))}</ul>
      )}
    </section>
  );
}

function Activity({ clientId }: { clientId: string }) {
  const acts = useActivities(clientId);
  const add = useAddActivity();
  const [kind, setKind] = useState<'note' | 'call' | 'meeting'>('note');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = validate(noteSchema, { summary, kind });
    if (r.errors) { setErrors(r.errors); return; }
    setErrors({});
    add.mutate({ client_id: clientId, kind: r.data.kind, summary: r.data.summary }, { onSuccess: () => { setSummary(''); void acts.refetch(); } });
  };
  return (
    <section aria-labelledby="c-act">
      <h3 id="c-act" className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Activity history</h3>
      <form onSubmit={submit} noValidate className="mb-4 space-y-3 rounded-xl border border-line p-3">
        <SelectField label="Type" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="note">Note</option><option value="call">Call log</option><option value="meeting">Meeting log</option>
        </SelectField>
        <TextareaField label="What happened?" value={summary} onChange={(e) => setSummary(e.target.value)} error={errors.summary} rows={3} />
        <Button type="submit" size="sm" loading={add.isPending}>Add to history</Button>
      </form>
      {acts.isPending ? <div aria-busy="true" className="space-y-2"><Skeleton className="h-10" /><Skeleton className="h-10" /><span role="status" className="sr-only">Loading activity</span></div>
        : acts.isError ? <ErrorBanner error={acts.error} onRetry={() => void acts.refetch()} />
        : acts.data.length === 0 ? <p className="text-sm text-ink-muted">No activity yet.</p>
        : <ol className="relative space-y-4 border-l border-line pl-5">{acts.data.map((a) => (
          <li key={a.id} className="relative">
            <span aria-hidden className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-gold-500 ring-1 ring-gold-300" />
            <p className="text-xs text-ink-muted">{ACTIVITY_LABEL[a.kind] ?? a.kind} · {formatDateTime(a.created_at)}</p>
            <p className="whitespace-pre-wrap text-sm">{a.summary}</p>
          </li>))}</ol>}
    </section>
  );
}

