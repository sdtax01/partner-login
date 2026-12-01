import { useMemo, useState, type FormEvent } from 'react';
import { ExternalLink, MessageCircleMore, ShieldCheck, ShieldOff, X } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusPill, Badge } from '@/components/ui/Badge';
import { Tabs, TabPanel } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { SelectField, TextField, TextareaField } from '@/components/ui/FormField';
import { formatDateTime, formatMobile, isoToIstInput, istInputToIso } from '@/lib/format';
import { isNotInFuture } from '@/lib/followups';
import { fillTemplate, unresolvedPlaceholders } from '@/lib/whatsapp';
import { waDisplay, waEligibility, waNumber } from '@/lib/waStatus';
import { consentSchema, waScheduleSchema, withdrawSchema, validate, type FieldErrors } from '@/lib/validation';
import type { Client, ConsentRecord, WhatsAppReminder } from '@/lib/types';
import { useNow } from '@/hooks/useNow';
import { useAuth } from '@/auth/context';
import { useCancelWhatsApp, useClients, useMarkWhatsAppOpened, useRecordConsent, useScheduleWhatsApp, useTemplates, useWhatsApp, useWhatsAppConsent } from './api';
import { QueryView, clientName } from './parts';
import { useToast } from '@/components/ui/Toast';

const IST_NOTE = 'Times are in India Standard Time (IST).';
const inOneHour = () => isoToIstInput(new Date(Date.now() + 3_600_000));

export default function WhatsAppPage() {
  const wa = useWhatsApp();
  const clients = useClients();
  const consent = useWhatsAppConsent();
  const now = useNow();
  const [tab, setTab] = useState('reminders');
  const [scheduling, setScheduling] = useState(false);
  const [cancelling, setCancelling] = useState<WhatsAppReminder | null>(null);
  const [consentFor, setConsentFor] = useState<{ client: Client; mode: 'grant' | 'withdraw' } | null>(null);
  const cancel = useCancelWhatsApp();
  const markOpened = useMarkWhatsAppOpened();
  const toast = useToast();

  const consentMap = useMemo(() => consent.data ?? {}, [consent.data]);
  const consenting = useMemo(() => (clients.data ?? []).filter((c) => consentMap[c.id]?.granted), [clients.data, consentMap]);

  const open = (r: WhatsAppReminder) => {
    const el = waEligibility(r.client, consentMap[r.client_id]);
    const link = el.ok ? el.link?.(r.message_body) : null;
    if (!link) { toast.error(el.reason ?? 'This reminder cannot be opened.'); return; }
    window.open(link, '_blank', 'noopener,noreferrer');
    markOpened.mutate(r.id);
  };

  return (
    <>
      <PageHeader title="WhatsApp Reminders" description="Schedule reminders for clients who have agreed to receive WhatsApp messages. You send each message yourself from your own WhatsApp."
        actions={<Button variant="gold" icon={<MessageCircleMore className="h-4 w-4" aria-hidden />} onClick={() => setScheduling(true)}>Schedule reminder</Button>} />

      <p className="mb-4 rounded-xl border border-info-600/30 bg-info-50 px-4 py-3 text-sm text-info-700">
        Opening WhatsApp is recorded as <strong>WhatsApp opened</strong>, not as sent. Delivery is only shown as Sent or Delivered when the WhatsApp provider confirms it.
      </p>

      <Tabs label="WhatsApp sections" value={tab} onChange={setTab} tabs={[{ id: 'reminders', label: 'Reminders', count: wa.data?.length }, { id: 'consent', label: 'Client consent', count: clients.data?.length }]} />

      {tab === 'reminders' ? (
        <TabPanel label="Reminders">
          <QueryView query={wa} label="WhatsApp reminders" isEmpty={(d) => d.length === 0}
            empty={<Card><EmptyState icon={<MessageCircleMore className="h-6 w-6" aria-hidden />} title="No reminders yet" description="Schedule a reminder for a client who has agreed to WhatsApp messages."
              action={<Button variant="gold" onClick={() => setScheduling(true)}>Schedule reminder</Button>} /></Card>}>
            {(rows) => (
              <ul className="space-y-3" aria-label="WhatsApp reminders">
                {rows.map((r) => {
                  const d = waDisplay(r, now);
                  const el = waEligibility(r.client, consentMap[r.client_id]);
                  const name = r.client?.contact_person ?? 'Client';
                  return (
                    <li key={r.id} className="card p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="font-semibold">{clientName(r.client)}</p>
                        <StatusPill label={d.label} tone={d.tone} />
                      </div>
                      <p className="mt-1 text-sm text-ink-muted">For {formatDateTime(r.scheduled_for)}</p>
                      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-navy-50 p-3 text-sm">{r.message_body}</p>
                      {d.note && <p className="mt-2 text-sm text-ink-soft">{d.note}</p>}
                      {d.actionable && !el.ok && <p role="alert" className="mt-2 text-sm font-medium text-danger-700">{el.reason} You cannot open this reminder.</p>}
                      {d.actionable && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button size="sm" disabled={!el.ok} icon={<ExternalLink className="h-4 w-4" aria-hidden />} onClick={() => open(r)} aria-label={`Open WhatsApp for ${name}`}>Open WhatsApp</Button>
                          <Button size="sm" variant="ghost" icon={<X className="h-4 w-4" aria-hidden />} onClick={() => setCancelling(r)} aria-label={`Cancel reminder for ${name}`}>Cancel</Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </QueryView>
        </TabPanel>
      ) : (
        <TabPanel label="Client consent">
          <p className="mb-3 text-sm text-ink-muted">WhatsApp reminders are only available for clients whose latest consent record is granted. Record consent only after the client has actually agreed.</p>
          <QueryView query={clients} label="clients" isEmpty={(d) => d.length === 0}
            empty={<Card><EmptyState title="No clients yet" description="Add a lead first. You can record WhatsApp consent once you have spoken to them." /></Card>}>
            {(rows) => (
              <>
                {consent.isError && <p role="alert" className="mb-3 text-sm text-danger-700">Consent records could not be loaded, so no client is shown as consenting. <button type="button" className="font-semibold underline" onClick={() => void consent.refetch()}>Retry</button></p>}
                <ul className="space-y-3" aria-label="Client WhatsApp consent">
                  {rows.map((c) => {
                    const rec: ConsentRecord | undefined = consentMap[c.id];
                    return (
                      <li key={c.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                        <div className="min-w-0">
                          <p className="font-semibold">{clientName(c)}</p>
                          <p className="tabular text-sm text-ink-muted">{formatMobile(waNumber(c))}</p>
                          <p className="mt-1 text-sm text-ink-soft">
                            {consent.isPending ? 'Checking consent…' : !rec ? 'No consent recorded' : rec.granted ? `Consent granted on ${formatDateTime(rec.created_at)}` : `Consent withdrawn on ${formatDateTime(rec.created_at)}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {rec?.granted ? <Badge tone="success">Consent granted</Badge> : <Badge tone="neutral">{rec ? 'Withdrawn' : 'No consent'}</Badge>}
                          {rec?.granted
                            ? <Button size="sm" variant="secondary" icon={<ShieldOff className="h-4 w-4" aria-hidden />} onClick={() => setConsentFor({ client: c, mode: 'withdraw' })} aria-label={`Record withdrawal of consent for ${c.contact_person}`}>Withdraw</Button>
                            : <Button size="sm" icon={<ShieldCheck className="h-4 w-4" aria-hidden />} onClick={() => setConsentFor({ client: c, mode: 'grant' })} disabled={consent.isPending} aria-label={`Record consent for ${c.contact_person}`}>Record consent</Button>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </QueryView>
        </TabPanel>
      )}

      <ScheduleModal open={scheduling} onClose={() => setScheduling(false)} consenting={consenting} loading={clients.isPending || consent.isPending} onNeedConsent={() => { setScheduling(false); setTab('consent'); }} />
      <ConsentModal state={consentFor} onClose={() => setConsentFor(null)} />
      <ConfirmDialog open={!!cancelling} title="Cancel this reminder?" danger loading={cancel.isPending} confirmLabel="Cancel reminder" cancelLabel="Keep it"
        message={cancelling ? `The reminder for ${clientName(cancelling.client)} will not be sent.` : undefined}
        onCancel={() => setCancelling(null)} onConfirm={() => cancelling && cancel.mutate(cancelling.id, { onSuccess: () => setCancelling(null) })} />
    </>
  );
}

function ScheduleModal({ open, onClose, consenting, loading, onNeedConsent }: { open: boolean; onClose: () => void; consenting: Client[]; loading: boolean; onNeedConsent: () => void }) {
  const schedule = useScheduleWhatsApp();
  return (
    <Modal open={open} onClose={onClose} title="Schedule a WhatsApp reminder" description={IST_NOTE} dismissible={!schedule.isPending}
      footer={<><Button variant="secondary" onClick={onClose} disabled={schedule.isPending}>Cancel</Button><Button type="submit" form="wa-schedule" loading={schedule.isPending} disabled={loading || consenting.length === 0}>Schedule</Button></>}>
      {open && <ScheduleForm consenting={consenting} loading={loading} mutation={schedule} onDone={onClose} onNeedConsent={onNeedConsent} />}
    </Modal>
  );
}

function ScheduleForm({ consenting, loading, mutation, onDone, onNeedConsent }: { consenting: Client[]; loading: boolean; mutation: ReturnType<typeof useScheduleWhatsApp>; onDone: () => void; onNeedConsent: () => void }) {
  const templates = useTemplates();
  const { profile } = useAuth();
  const [v, setV] = useState({ client_id: '', template_id: '', body: '', when_local: inOneHour() });
  const [errors, setErrors] = useState<FieldErrors>({});
  const client = consenting.find((c) => c.id === v.client_id);
  const vars = { client_name: client?.contact_person, partner_name: profile?.full_name };

  const pickTemplate = (id: string) => {
    const t = templates.data?.find((x) => x.id === id);
    setV((s) => ({ ...s, template_id: id, body: t ? fillTemplate(t.body, vars) : s.body }));
  };
  const pickClient = (id: string) => {
    const c = consenting.find((x) => x.id === id);
    const t = templates.data?.find((x) => x.id === v.template_id);
    setV((s) => ({ ...s, client_id: id, body: t ? fillTemplate(t.body, { client_name: c?.contact_person, partner_name: profile?.full_name }) : s.body }));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = validate(waScheduleSchema, v);
    if (r.errors) { setErrors(r.errors); return; }
    if (isNotInFuture(r.data.when_local, new Date())) { setErrors({ when_local: 'Choose a time in the future.' }); return; }
    const left = unresolvedPlaceholders(r.data.body);
    if (left.length) { setErrors({ body: `Replace ${left.join(', ')} with real text before scheduling.` }); return; }
    setErrors({});
    mutation.mutate({ client: r.data.client_id, template: r.data.template_id || null, body: r.data.body, when: istInputToIso(r.data.when_local) }, { onSuccess: onDone });
  };
  return (
    <form id="wa-schedule" onSubmit={submit} noValidate className="space-y-4">
      <SelectField label="Client" value={v.client_id} onChange={(e) => pickClient(e.target.value)} error={errors.client_id} required disabled={loading} hint="Only clients with recorded WhatsApp consent are listed.">
        <option value="">{loading ? 'Loading clients…' : 'Choose a client…'}</option>
        {consenting.map((c) => <option key={c.id} value={c.id}>{clientName(c)}</option>)}
      </SelectField>
      {!loading && consenting.length === 0 && (
        <p className="text-sm text-ink-muted">No client has granted WhatsApp consent yet. <button type="button" className="font-semibold underline" onClick={onNeedConsent}>Record client consent</button></p>
      )}
      <SelectField label="Template" value={v.template_id} onChange={(e) => pickTemplate(e.target.value)} hint={templates.isError ? 'Templates could not be loaded. You can still write your own message.' : 'Optional. Approved templates only.'}>
        <option value="">{templates.isPending ? 'Loading templates…' : 'Write my own message'}</option>
        {(templates.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </SelectField>
      <TextareaField label="Message" value={v.body} onChange={(e) => setV((s) => ({ ...s, body: e.target.value }))} error={errors.body} required rows={5} maxLength={1000} />
      <TextField label="Date and time" type="datetime-local" value={v.when_local} onChange={(e) => setV((s) => ({ ...s, when_local: e.target.value }))} error={errors.when_local} required hint={IST_NOTE} />
    </form>
  );
}

function ConsentModal({ state, onClose }: { state: { client: Client; mode: 'grant' | 'withdraw' } | null; onClose: () => void }) {
  const record = useRecordConsent();
  const grant = state?.mode === 'grant';
  return (
    <Modal open={!!state} onClose={onClose} size="sm" dismissible={!record.isPending} title={grant ? 'Record WhatsApp consent' : 'Record consent withdrawal'} description={state ? clientName(state.client) : undefined}
      footer={<><Button variant="secondary" onClick={onClose} disabled={record.isPending}>Cancel</Button><Button type="submit" form="wa-consent" loading={record.isPending} variant={grant ? 'primary' : 'danger'}>{grant ? 'Record consent' : 'Record withdrawal'}</Button></>}>
      {state && <ConsentForm key={state.client.id + state.mode} state={state} mutation={record} onDone={onClose} />}
    </Modal>
  );
}

function ConsentForm({ state, mutation, onDone }: { state: { client: Client; mode: 'grant' | 'withdraw' }; mutation: ReturnType<typeof useRecordConsent>; onDone: () => void }) {
  const grant = state.mode === 'grant';
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = grant ? validate(consentSchema, { note, confirm }) : validate(withdrawSchema, { note });
    if (r.errors) { setErrors(r.errors); return; }
    setErrors({});
    mutation.mutate({ client: state.client.id, granted: grant, note: r.data.note }, { onSuccess: onDone });
  };
  return (
    <form id="wa-consent" onSubmit={submit} noValidate className="space-y-4">
      <TextareaField label={grant ? 'How did the client agree?' : 'Note'} value={note} onChange={(e) => setNote(e.target.value)} error={errors.note} rows={3} maxLength={500} required={grant} data-autofocus
        hint={grant ? 'For example: Agreed on a phone call on 12 Nov. This is kept as a record.' : 'Optional.'} />
      {grant && (
        <div>
          <label className="flex min-h-[44px] items-start gap-3 text-sm font-semibold">
            <input type="checkbox" className="mt-0.5 h-5 w-5 rounded border-line accent-navy-900" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} aria-describedby={errors.confirm ? 'wa-confirm-err' : undefined} />
            I confirm this client has agreed to receive WhatsApp messages about Shree Digitax services.
          </label>
          {errors.confirm && <p id="wa-confirm-err" role="alert" className="text-sm font-medium text-danger-700">{errors.confirm}</p>}
        </div>
      )}
    </form>
  );
}
