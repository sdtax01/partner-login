import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { SelectField, TextareaField, TextField } from '@/components/ui/FormField';
import { StatusPill, Badge } from '@/components/ui/Badge';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { EmptyState, ErrorBanner } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { CLIENT_STATUS_LABEL, CLIENT_STATUS_TONE } from '@/lib/constants';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatInr, formatMobile, istDateKey } from '@/lib/format';
import type { Client } from '@/lib/types';
import { useAdminAccess } from '../AdminContext';
import {
  useAdminServices, useCreateAccount, useCreateAgreement, usePartnerAgreements, usePartnerClients, useSetAccountStatus, useSetPartnerStatus, useSetStaffModules,
} from '../api';
import { diffModules, hasFieldErrors, validateAgreement, validateNewAccount, type AgreementInput, type NewAccountInput } from '../logic';
import { MODULE_LABEL, STAFF_MODULES } from '../permissions';
import type { AdminAgreement, PartnerRow, StaffRow } from '../types';
import { AsyncConfirm, DetailRow, ReasonDialog, SectionTitle } from '../parts';

const Err = ({ msg }: { msg: string | null }) => (msg ? <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-700">{msg}</p> : null);

// ------------------------------------------------------------------ create account (Edge Function create-account)
export function CreateAccountModal({ kind, open, onClose }: { kind: 'staff' | 'partner'; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const create = useCreateAccount();
  const blank: NewAccountInput = { kind, full_name: '', email: '', mobile: '', city: '', modules: [] };
  const [v, setV] = useState(blank);
  const [shown, setShown] = useState(false);
  const [fail, setFail] = useState<string | null>(null);
  useEffect(() => { if (open) { setV({ kind, full_name: '', email: '', mobile: '', city: '', modules: [] }); setShown(false); setFail(null); } }, [open, kind]);
  const errors = validateNewAccount(v);
  const set = <K extends keyof NewAccountInput>(k: K, x: NewAccountInput[K]) => setV((p) => ({ ...p, [k]: x }));
  const e = (k: keyof typeof errors) => (shown ? errors[k] ?? null : null);

  const submit = async () => {
    setShown(true);
    if (hasFieldErrors(errors)) return;
    setFail(null);
    try { await create.mutateAsync(v); toast.success(`${kind === 'staff' ? 'Staff' : 'Partner'} account created. A sign-in invitation is on its way.`); onClose(); } catch (x) { setFail(errorMessage(x)); }
  };

  return (
    <Modal open={open} onClose={onClose} title={kind === 'staff' ? 'Add a staff member' : 'Add a partner'} description="They receive an email invitation to set a password." dismissible={!create.isPending}
      footer={<><Button variant="secondary" onClick={onClose} disabled={create.isPending}>Cancel</Button><Button onClick={() => void submit()} loading={create.isPending}>Create account</Button></>}>
      <form noValidate onSubmit={(ev) => { ev.preventDefault(); void submit(); }} className="space-y-3">
        <TextField label="Full name" required value={v.full_name} onChange={(x) => set('full_name', x.target.value)} error={e('full_name')} autoComplete="off" data-autofocus />
        <TextField label="Email" required type="email" value={v.email} onChange={(x) => set('email', x.target.value)} error={e('email')} autoComplete="off" />
        {kind === 'partner' ? (
          <>
            <TextField label="Mobile" required inputMode="tel" value={v.mobile} onChange={(x) => set('mobile', x.target.value)} error={e('mobile')} autoComplete="off" />
            <TextField label="City" required value={v.city} onChange={(x) => set('city', x.target.value)} error={e('city')} autoComplete="off" />
          </>
        ) : <ModulePicker value={v.modules} onChange={(m) => set('modules', m)} error={e('modules')} />}
        <Err msg={fail} />
      </form>
    </Modal>
  );
}

function ModulePicker({ value, onChange, error }: { value: string[]; onChange: (m: string[]) => void; error?: string | null }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-ink">Modules this person can use</legend>
      {STAFF_MODULES.map((m) => (
        <label key={m} className="flex min-h-[44px] items-start gap-3 rounded-lg border border-line p-2.5 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={value.includes(m)} onChange={(e) => onChange(e.target.checked ? [...value, m] : value.filter((x) => x !== m))} />
          <span><span className="font-medium">{MODULE_LABEL[m].label}</span><span className="block text-xs text-ink-muted">{MODULE_LABEL[m].help}</span></span>
        </label>
      ))}
      {error && <p role="alert" className="text-sm text-danger-700">{error}</p>}
    </fieldset>
  );
}

// ------------------------------------------------------------------ staff panel
export function StaffPanel({ rows, loading, error, onRetry }: { rows: StaffRow[] | undefined; loading: boolean; error: unknown; onRetry: () => void }) {
  const toast = useToast();
  const setStatus = useSetAccountStatus();
  const setModules = useSetStaffModules();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<StaffRow | null>(null);
  const [toggle, setToggle] = useState<StaffRow | null>(null);
  const [mods, setMods] = useState<string[]>([]);
  useEffect(() => { if (editing) setMods([...editing.modules]); }, [editing]);

  const cols: Column<StaffRow>[] = [
    { key: 'name', header: 'Name', primary: true, cell: (s) => <><span className="font-medium">{s.full_name}</span><span className="block text-xs text-ink-muted">{s.email}</span></>, sortValue: (s) => s.full_name },
    { key: 'status', header: 'Status', cell: (s) => <StatusPill label={s.status === 'active' ? 'Active' : 'Suspended'} tone={s.status === 'active' ? 'success' : 'danger'} />, sortValue: (s) => s.status },
    { key: 'mods', header: 'Modules', cell: (s) => (s.modules.length ? <span className="flex flex-wrap gap-1">{s.modules.map((m) => <Badge key={m}>{MODULE_LABEL[m as keyof typeof MODULE_LABEL]?.label ?? m}</Badge>)}</span> : <span className="text-ink-muted">None</span>) },
    { key: 'act', header: 'Actions', cell: (s) => (
      <span className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setEditing(s)}>Edit modules</Button>
        <Button size="sm" variant={s.status === 'active' ? 'danger' : 'secondary'} onClick={() => setToggle(s)}>{s.status === 'active' ? 'Suspend' : 'Reactivate'}</Button>
      </span>) },
  ];
  const diff = editing ? diffModules(editing.modules, mods) : { added: [], removed: [] };

  return (
    <>
      <div className="mb-3 flex justify-end"><Button icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setCreating(true)}>Add staff</Button></div>
      <DataTable label="Staff" columns={cols} rows={rows} rowKey={(s) => s.id} loading={loading} error={error} onRetry={onRetry} emptyTitle="No staff accounts yet" emptyDescription="Add a staff member and choose which modules they can use." />
      <CreateAccountModal kind="staff" open={creating} onClose={() => setCreating(false)} />

      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Modules for ${editing?.full_name ?? ''}`} dismissible={!setModules.isPending}
        footer={<><Button variant="secondary" onClick={() => setEditing(null)} disabled={setModules.isPending}>Cancel</Button>
          <Button loading={setModules.isPending} disabled={diff.added.length + diff.removed.length === 0}
            onClick={() => { if (editing) setModules.mutate({ id: editing.id, modules: mods }, { onSuccess: () => { toast.success('Permissions updated.'); setEditing(null); }, onError: (x) => toast.error(errorMessage(x)) }); }}>Save permissions</Button></>}>
        <ModulePicker value={mods} onChange={setMods} />
        {diff.removed.length > 0 && <p className="mt-3 text-sm text-warning-700" role="status">Removing access takes effect immediately: {diff.removed.join(', ')}.</p>}
      </Modal>

      <AsyncConfirm open={!!toggle} onClose={() => setToggle(null)} danger={toggle?.status === 'active'} title={toggle?.status === 'active' ? `Suspend ${toggle?.full_name}?` : `Reactivate ${toggle?.full_name}?`}
        message={toggle?.status === 'active' ? 'They will lose access to the admin portal immediately.' : 'They will be able to sign in again with their existing modules.'}
        confirmLabel={toggle?.status === 'active' ? 'Suspend' : 'Reactivate'}
        onConfirm={async () => { if (!toggle) return; await setStatus.mutateAsync({ id: toggle.id, status: toggle.status === 'active' ? 'suspended' : 'active' }); toast.success('Account updated.'); }} />
    </>
  );
}

// ------------------------------------------------------------------ agreements
function AgreementModal({ partnerId, open, onClose }: { partnerId: string; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const services = useAdminServices();
  const create = useCreateAgreement(partnerId);
  const blank: AgreementInput = { service_id: '', share_type: 'percent', pct: '', fixed: '', from: istDateKey(), conditions: '', special: '' };
  const [v, setV] = useState(blank);
  const [shown, setShown] = useState(false);
  const [fail, setFail] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { if (open) { setV({ service_id: '', share_type: 'percent', pct: '', fixed: '', from: istDateKey(), conditions: '', special: '' }); setShown(false); setFail(null); setConfirm(false); } }, [open]);
  const errors = validateAgreement(v);
  const set = <K extends keyof AgreementInput>(k: K, x: AgreementInput[K]) => setV((p) => ({ ...p, [k]: x }));

  const submit = async () => {
    setFail(null);
    try { await create.mutateAsync(v); toast.success('Agreement saved. The previous agreement for this scope ends the day before.'); onClose(); } catch (x) { setFail(errorMessage(x)); setConfirm(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="New agreement" description="Rates apply from the date you choose. Any agreement already running for the same service is closed the day before." dismissible={!create.isPending}
      footer={confirm
        ? <><Button variant="secondary" onClick={() => setConfirm(false)} disabled={create.isPending}>Back</Button><Button onClick={() => void submit()} loading={create.isPending}>Confirm and save</Button></>
        : <><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={() => { setShown(true); if (!hasFieldErrors(errors)) setConfirm(true); }}>Review</Button></>}>
      {confirm ? (
        <div className="space-y-2 text-sm" role="group" aria-label="Confirm agreement">
          <p>Please check before saving. Commission on payments from {v.from} onward will use this.</p>
          <dl>
            <DetailRow label="Service">{services.data?.find((s) => s.id === v.service_id)?.name ?? 'All services'}</DetailRow>
            <DetailRow label="Partner share">{v.share_type === 'percent' ? `${v.pct}%` : `${formatInr(Number(v.fixed))} fixed`}</DetailRow>
            <DetailRow label="Effective from">{formatDate(v.from)}</DetailRow>
          </dl>
          <Err msg={fail} />
        </div>
      ) : (
        <form noValidate onSubmit={(ev) => { ev.preventDefault(); setShown(true); if (!hasFieldErrors(errors)) setConfirm(true); }} className="space-y-3">
          <SelectField label="Applies to" value={v.service_id} onChange={(x) => set('service_id', x.target.value)} hint={services.isError ? 'Services could not be loaded; only "All services" is available.' : undefined}>
            <option value="">All services</option>
            {(services.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </SelectField>
          <SelectField label="Share type" value={v.share_type} onChange={(x) => set('share_type', x.target.value as AgreementInput['share_type'])}>
            <option value="percent">Percentage of eligible amount</option><option value="fixed">Fixed amount per payment</option>
          </SelectField>
          {v.share_type === 'percent'
            ? <TextField label="Partner share (%)" required inputMode="decimal" value={v.pct} onChange={(x) => set('pct', x.target.value)} error={shown ? errors.pct ?? null : null} />
            : <TextField label="Fixed amount (INR)" required inputMode="decimal" value={v.fixed} onChange={(x) => set('fixed', x.target.value)} error={shown ? errors.fixed ?? null : null} />}
          <TextField label="Effective from" required type="date" value={v.from} onChange={(x) => set('from', x.target.value)} error={shown ? errors.from ?? null : null} />
          <TextareaField label="Eligibility conditions (optional)" rows={2} value={v.conditions} onChange={(x) => set('conditions', x.target.value)} />
          <TextareaField label="Special terms (optional)" rows={2} value={v.special} onChange={(x) => set('special', x.target.value)} />
          <Err msg={fail} />
        </form>
      )}
    </Modal>
  );
}

// ------------------------------------------------------------------ partner drawer
export function PartnerDrawer({ partnerId, partner, loading, onClose }: { partnerId: string | null; partner: PartnerRow | null; loading: boolean; onClose: () => void }) {
  const { isSuperAdmin, can } = useAdminAccess();
  const toast = useToast();
  const setStatus = useSetPartnerStatus();
  const clients = usePartnerClients(partnerId);
  const agreements = usePartnerAgreements(partnerId);
  const [dlg, setDlg] = useState<'suspend' | 'activate' | 'agreement' | null>(null);

  const clientCols: Column<Client>[] = useMemo(() => [
    { key: 'n', header: 'Client', primary: true, cell: (c) => (can('crm') ? <Link className="font-medium underline" to={`/admin/crm/${c.id}`}>{c.contact_person}</Link> : c.contact_person), sortValue: (c) => c.contact_person },
    { key: 'b', header: 'Business', cell: (c) => c.business_name },
    { key: 's', header: 'Stage', cell: (c) => <StatusPill label={CLIENT_STATUS_LABEL[c.status]} tone={CLIENT_STATUS_TONE[c.status]} />, sortValue: (c) => c.status },
  ], [can]);
  const agCols: Column<AdminAgreement>[] = [
    { key: 's', header: 'Service', primary: true, cell: (a) => a.service?.name ?? 'All services' },
    { key: 'r', header: 'Partner share', cell: (a) => (a.share_type === 'percent' ? `${a.partner_pct}%` : `${formatInr(a.fixed_amount)} fixed`) },
    { key: 'f', header: 'From', cell: (a) => formatDate(a.effective_from), sortValue: (a) => a.effective_from },
    { key: 't', header: 'To', cell: (a) => (a.effective_to ? formatDate(a.effective_to) : 'Current'), sortValue: (a) => a.effective_to ?? '9999' },
  ];

  return (
    <Modal open={!!partnerId} onClose={onClose} variant="drawer" size="lg" title={partner?.profile?.full_name ?? 'Partner'} description={partner?.partner_code}>
      {loading ? <div aria-busy="true" className="space-y-3"><Skeleton className="h-6" /><Skeleton className="h-40" /><span role="status" className="sr-only">Loading partner</span></div>
        : !partner ? <EmptyState title="Partner not found" description="This partner does not exist or you no longer have access." />
        : (
          <div className="space-y-8">
            <section aria-labelledby="pd-info">
              <SectionTitle id="pd-info">Details</SectionTitle>
              <dl>
                <DetailRow label="Status"><StatusPill label={partner.status === 'active' ? 'Active' : 'Suspended'} tone={partner.status === 'active' ? 'success' : 'danger'} /></DetailRow>
                <DetailRow label="Email">{partner.profile?.email}</DetailRow><DetailRow label="Mobile">{partner.profile?.mobile ? formatMobile(partner.profile.mobile) : null}</DetailRow>
                <DetailRow label="City">{partner.city}</DetailRow><DetailRow label="Joined">{formatDate(partner.joined_at)}</DetailRow>
                {partner.status === 'suspended' && <DetailRow label="Reason">{partner.suspended_reason}</DetailRow>}
              </dl>
              {isSuperAdmin && (
                <div className="mt-3">
                  {partner.status === 'active'
                    ? <Button variant="danger" onClick={() => setDlg('suspend')}>Suspend partner</Button>
                    : <Button variant="secondary" onClick={() => setDlg('activate')}>Reactivate partner</Button>}
                </div>
              )}
            </section>

            <section aria-labelledby="pd-ag">
              <div className="mb-2 flex items-center justify-between gap-2"><SectionTitle id="pd-ag">Agreements</SectionTitle>
                {isSuperAdmin && <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setDlg('agreement')}>New agreement</Button>}</div>
              {agreements.isError && <ErrorBanner error={agreements.error} onRetry={() => void agreements.refetch()} />}
              <DataTable label="Agreements" columns={agCols} rows={agreements.data} rowKey={(a) => a.id} loading={agreements.isPending} pageSize={5}
                emptyTitle="No agreements" emptyDescription="Commission cannot be calculated for this partner until an agreement is added." />
            </section>

            <section aria-labelledby="pd-cl">
              <SectionTitle id="pd-cl">Clients</SectionTitle>
              <DataTable label="Partner clients" columns={clientCols} rows={clients.data} rowKey={(c) => c.id} loading={clients.isPending} error={clients.error} onRetry={() => void clients.refetch()} pageSize={5}
                emptyTitle="No clients yet" emptyDescription="Clients this partner brings in will be listed here." />
            </section>

            <ReasonDialog open={dlg === 'suspend'} title={`Suspend ${partner.profile?.full_name ?? 'partner'}?`} description="They will not be able to sign in or add leads until reactivated. Their data is kept." label="Reason for suspension" confirmLabel="Suspend partner" danger
              onClose={() => setDlg(null)} onConfirm={async (reason) => { await setStatus.mutateAsync({ id: partner.id, status: 'suspended', reason }); toast.success('Partner suspended.'); }} />
            <AsyncConfirm open={dlg === 'activate'} onClose={() => setDlg(null)} title="Reactivate this partner?" message="They will be able to sign in and work with clients again." confirmLabel="Reactivate"
              onConfirm={async () => { await setStatus.mutateAsync({ id: partner.id, status: 'active' }); toast.success('Partner reactivated.'); }} />
            <AgreementModal partnerId={partner.id} open={dlg === 'agreement'} onClose={() => setDlg(null)} />
          </div>
        )}
    </Modal>
  );
}
