import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorBanner } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { SelectField, TextField } from '@/components/ui/FormField';
import { StatusPill } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { ACTIVITY_LABEL, CLIENT_STATUS_LABEL, CLIENT_STATUS_TONE } from '@/lib/constants';
import { AppError } from '@/lib/errors';
import { formatDate, formatDateTime, formatInr, formatMobile } from '@/lib/format';
import { useAdminAccess } from '../AdminContext';
import { useApproveOnboarding, useClientActivities, useClientOwnership, useDuplicates, usePartners, useReassignClient, useResolveDuplicate } from '../api';
import { canApproveOnboarding, parseAgreedFee, partnerLabel } from '../logic';
import type { AdminClient, DuplicateAction, DuplicateFlag } from '../types';
import { AsyncConfirm, DetailRow, ReasonDialog, SectionTitle } from '../parts';

// ------------------------------------------------------------------ duplicate resolution
const ACTION_COPY: Record<DuplicateAction, { label: string; title: string; done: string; danger?: boolean }> = {
  dismissed: { label: 'Dismiss', title: 'Dismiss this duplicate flag?', done: 'Flag dismissed.' },
  kept_existing_owner: { label: 'Keep owner', title: 'Keep the existing owner?', done: 'Existing owner kept.' },
  reassigned: { label: 'Reassign', title: 'Give this client to the partner who submitted it?', done: 'Client reassigned and flag resolved.', danger: true },
};

export function DuplicateActions({ flag }: { flag: DuplicateFlag }) {
  const toast = useToast();
  const resolve = useResolveDuplicate();
  const [action, setAction] = useState<DuplicateAction | null>(null);
  if (flag.status !== 'open') return <span className="text-xs text-ink-muted">{flag.resolution_note ?? 'Resolved'}</span>;
  const copy = action ? ACTION_COPY[action] : null;
  return (
    <>
      <span className="flex flex-wrap gap-2">
        {(Object.keys(ACTION_COPY) as DuplicateAction[]).filter((a) => a !== 'reassigned' || flag.attempted_partner).map((a) => (
          <Button key={a} size="sm" variant="secondary" onClick={() => setAction(a)}>{ACTION_COPY[a].label}</Button>
        ))}
      </span>
      <ReasonDialog open={!!action} title={copy?.title ?? ''} label="Note for the record" confirmLabel={copy?.label ?? 'Confirm'} danger={copy?.danger} onClose={() => setAction(null)}
        description={action === 'reassigned' ? `${flag.existing?.contact_person ?? 'The client'} will move to ${partnerLabel(flag.attempted)}. Pending follow-ups move with them.` : undefined}
        onConfirm={async (note) => { await resolve.mutateAsync({ flag: flag.id, action: action!, note }); toast.success(copy!.done); }} />
    </>
  );
}

// ------------------------------------------------------------------ client drawer
export function ClientDrawer({ clientId, client, loading, onClose }: { clientId: string | null; client: AdminClient | null; loading: boolean; onClose: () => void }) {
  return (
    <Modal open={!!clientId} onClose={onClose} variant="drawer" size="lg" title={client?.contact_person ?? 'Client'} description={client?.business_name ?? undefined}>
      {loading ? <div aria-busy="true" className="space-y-3"><Skeleton className="h-6" /><Skeleton className="h-40" /><span role="status" className="sr-only">Loading client</span></div>
        : !client ? <EmptyState title="Client not found" description="This client does not exist or you no longer have access." />
        : <ClientBody key={client.id} client={client} />}
    </Modal>
  );
}

function ClientBody({ client }: { client: AdminClient }) {
  const { can } = useAdminAccess();
  const toast = useToast();
  const partners = usePartners();
  const acts = useClientActivities(client.id);
  const owners = useClientOwnership(client.id);
  const dupes = useDuplicates();
  const reassign = useReassignClient();
  const onboard = useApproveOnboarding();
  const [dlg, setDlg] = useState<'reassign' | 'onboard' | null>(null);
  const [target, setTarget] = useState('');
  const [fee, setFee] = useState('');
  const feeValue = parseAgreedFee(fee);
  const feeError = Number.isNaN(feeValue) ? 'Enter a valid amount in rupees, or leave it blank.' : null;
  const openFlags = (dupes.data ?? []).filter((d) => d.status === 'open' && d.existing_client_id === client.id);
  const nameOf = (id: string | null) => (id ? partnerLabel(partners.data?.find((p) => p.id === id) ?? { partner_code: id.slice(0, 8), profile: null }) : 'Direct (no partner)');
  const targets = (partners.data ?? []).filter((p) => p.status === 'active' && p.id !== client.partner_id);

  return (
    <div className="space-y-8">
      <section aria-labelledby="cd-info">
        <SectionTitle id="cd-info">Details</SectionTitle>
        <dl>
          <DetailRow label="Stage"><StatusPill label={CLIENT_STATUS_LABEL[client.status]} tone={CLIENT_STATUS_TONE[client.status]} /></DetailRow>
          <DetailRow label="Owner">{partnerLabel(client.partner)}</DetailRow>
          <DetailRow label="Mobile">{formatMobile(client.mobile)}</DetailRow><DetailRow label="WhatsApp">{client.whatsapp ? formatMobile(client.whatsapp) : null}</DetailRow>
          <DetailRow label="Email">{client.email}</DetailRow><DetailRow label="City">{client.city}</DetailRow>
          <DetailRow label="Service">{client.service?.name}</DetailRow>
          <DetailRow label="Estimated value">{client.est_value !== null ? formatInr(client.est_value) : null}</DetailRow>
          <DetailRow label="Lead source">{client.lead_source}</DetailRow><DetailRow label="First contact">{formatDate(client.first_contact_date)}</DetailRow>
          <DetailRow label="Notes">{client.notes}</DetailRow>
        </dl>
        {can('crm') && (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button variant="secondary" onClick={() => { setTarget(''); setDlg('reassign'); }}>Reassign client</Button>
            {canApproveOnboarding(client.status) && <Button onClick={() => { setFee(''); setDlg('onboard'); }}>Approve onboarding</Button>}
          </div>
        )}
      </section>

      {openFlags.length > 0 && (
        <section aria-labelledby="cd-dup"><SectionTitle id="cd-dup">Open duplicate flags</SectionTitle>
          <ul className="space-y-2">{openFlags.map((d) => <li key={d.id} className="rounded-lg border border-warning-600/30 bg-warning-50 p-3 text-sm"><p>Also submitted by {partnerLabel(d.attempted)} (matched on {d.matched_on}).</p><div className="mt-2"><DuplicateActions flag={d} /></div></li>)}</ul>
        </section>
      )}

      <section aria-labelledby="cd-own"><SectionTitle id="cd-own">Ownership history</SectionTitle>
        {owners.isError ? <ErrorBanner error={owners.error} onRetry={() => void owners.refetch()} />
          : owners.isPending ? <Skeleton className="h-10" />
          : owners.data.length === 0 ? <p className="text-sm text-ink-muted">Ownership has not changed since the client was added.</p>
          : <ol className="space-y-2 text-sm">{owners.data.map((o) => <li key={o.id} className="rounded-lg border border-line p-3"><p>{nameOf(o.from_partner)} to {nameOf(o.to_partner)}</p><p className="text-xs text-ink-muted">{formatDateTime(o.changed_at)}{o.reason ? ` · ${o.reason}` : ''}</p></li>)}</ol>}
      </section>

      <section aria-labelledby="cd-act"><SectionTitle id="cd-act">Activity</SectionTitle>
        {acts.isError ? <ErrorBanner error={acts.error} onRetry={() => void acts.refetch()} />
          : acts.isPending ? <div aria-busy="true"><Skeleton className="h-16" /><span role="status" className="sr-only">Loading activity</span></div>
          : acts.data.length === 0 ? <p className="text-sm text-ink-muted">No activity recorded yet.</p>
          : <ol className="space-y-2 text-sm">{acts.data.map((a) => <li key={a.id} className="rounded-lg border border-line p-3"><p><span className="font-semibold">{ACTIVITY_LABEL[a.kind] ?? a.kind}</span> · {a.summary}</p><p className="text-xs text-ink-muted">{formatDateTime(a.created_at)}</p></li>)}</ol>}
        <p className="mt-2 text-xs text-ink-muted">Need to see the follow-up tasks? Open <Link className="underline" to="/admin/followups">Follow-ups</Link>.</p>
      </section>

      <ReasonDialog open={dlg === 'reassign'} onClose={() => setDlg(null)} title={`Reassign ${client.contact_person}`} description="Pending follow-ups move to the new owner, who is notified. The reason is kept in the ownership history." label="Reason for the change" confirmLabel="Reassign"
        onConfirm={async (reason) => {
          if (target === '') throw new AppError('Choose who should own this client.', 'validation');
          await reassign.mutateAsync({ client: client.id, to: target === 'direct' ? null : target, reason }); toast.success('Client reassigned.');
        }}>
        <SelectField label="New owner" required value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Choose…</option>
          {client.partner_id !== null && <option value="direct">Direct (no partner)</option>}
          {targets.map((p) => <option key={p.id} value={p.id}>{partnerLabel(p)}</option>)}
        </SelectField>
      </ReasonDialog>

      <AsyncConfirm open={dlg === 'onboard'} onClose={() => setDlg(null)} title="Approve onboarding?" confirmLabel="Approve onboarding"
        message="This creates the service order for this client. The client's stage becomes Onboarding Approved."
        onConfirm={async () => {
          if (feeError) throw new AppError(feeError, 'validation');
          await onboard.mutateAsync({ client: client.id, fee: feeValue }); toast.success('Onboarding approved.');
        }}>
        <TextField label="Agreed fee in INR (optional)" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} error={feeError} />
      </AsyncConfirm>
    </div>
  );
}
