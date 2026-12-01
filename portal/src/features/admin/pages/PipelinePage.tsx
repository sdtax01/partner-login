import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/FormField';
import { StatusPill } from '@/components/ui/Badge';
import { EmptyState, ErrorBanner } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { CLIENT_STATUS_LABEL, CLIENT_STATUS_ORDER, CLIENT_STATUS_TONE } from '@/lib/constants';
import { errorMessage } from '@/lib/errors';
import { formatInr } from '@/lib/format';
import { groupByStatus } from '@/lib/kanban';
import type { ClientStatus } from '@/lib/types';
import { useAdminClients, useMoveClientStatus, usePartners } from '../api';
import { adminMoveTargets, filterClients, EMPTY_CLIENT_FILTER, partnerLabel } from '../logic';
import { AsyncConfirm, SearchBox } from '../parts';
import type { AdminClient } from '../types';

export default function PipelinePage() {
  const clients = useAdminClients();
  const partners = usePartners();
  const move = useMoveClientStatus();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [owner, setOwner] = useState('all');
  const [pending, setPending] = useState<{ client: AdminClient; to: ClientStatus } | null>(null);

  const byId = useMemo(() => new Map((clients.data ?? []).map((c) => [c.id, c])), [clients.data]);
  const columns = useMemo(() => groupByStatus(filterClients(clients.data ?? [], { ...EMPTY_CLIENT_FILTER, q, owner })), [clients.data, q, owner]);

  const doMove = async (c: AdminClient, to: ClientStatus) => { await move.mutateAsync({ id: c.id, status: to }); toast.success(`${c.contact_person} moved to ${CLIENT_STATUS_LABEL[to]}.`); };
  const request = (c: AdminClient, to: ClientStatus) => {
    if (to === 'lost') { setPending({ client: c, to }); return; }
    doMove(c, to).catch((e) => toast.error(errorMessage(e)));
  };

  return (
    <>
      <PageHeader title="Lead pipeline" description="Every client by stage. Onboarding approval is done from the client record so the service order is created." />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBox value={q} onChange={setQ} label="Search pipeline" placeholder="Name, business, mobile" />
        <div className="sm:w-64"><label className="sr-only" htmlFor="pl-owner">Owner</label>
          <Select id="pl-owner" value={owner} onChange={(e) => setOwner(e.target.value)}><option value="all">All owners</option><option value="direct">Direct (no partner)</option>{(partners.data ?? []).map((p) => <option key={p.id} value={p.id}>{partnerLabel(p)}</option>)}</Select></div>
      </div>

      {clients.isError ? <ErrorBanner error={clients.error} onRetry={() => void clients.refetch()} />
        : clients.isPending ? <div aria-busy="true" className="flex gap-3 overflow-hidden"><Skeleton className="h-64 w-72 shrink-0" /><Skeleton className="h-64 w-72 shrink-0" /><Skeleton className="h-64 w-72 shrink-0" /><span role="status" className="sr-only">Loading pipeline</span></div>
        : clients.data.length === 0 ? <Card><EmptyState title="No leads yet" description="Leads added by partners appear here, grouped by stage." /></Card>
        : (
          <div role="region" aria-label="Pipeline board, scrolls sideways" tabIndex={0} className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
            {CLIENT_STATUS_ORDER.map((s) => (
              <section key={s} aria-labelledby={`col-${s}`} className="w-72 shrink-0 rounded-xl border border-line bg-navy-50/60 p-2">
                <h2 id={`col-${s}`} className="mb-2 flex items-center justify-between px-1 text-sm font-semibold"><span>{CLIENT_STATUS_LABEL[s]}</span><span className="rounded-full bg-white px-2 text-xs text-ink-muted">{columns[s].length}</span></h2>
                <ul className="space-y-2">
                  {columns[s].length === 0 && <li className="px-1 py-3 text-xs text-ink-muted">No clients in this stage.</li>}
                  {columns[s].map((raw) => {
                    const c = byId.get(raw.id)!;
                    const id = `mv-${c.id}`;
                    return (
                      <li key={c.id} className="rounded-lg border border-line bg-white p-3 text-sm shadow-sm">
                        <Link to={`/admin/crm/${c.id}`} className="font-semibold underline-offset-2 hover:underline">{c.contact_person}</Link>
                        {c.business_name && <p className="text-xs text-ink-muted">{c.business_name}</p>}
                        <p className="mt-1 text-xs text-ink-soft">{partnerLabel(c.partner)}</p>
                        <p className="text-xs text-ink-muted">{[c.service?.name, c.est_value !== null ? formatInr(c.est_value) : null].filter(Boolean).join(' · ')}</p>
                        <div className="mt-2 flex items-center gap-2"><StatusPill label={CLIENT_STATUS_LABEL[c.status]} tone={CLIENT_STATUS_TONE[c.status]} /></div>
                        <label htmlFor={id} className="sr-only">Move {c.contact_person} to another stage</label>
                        <Select id={id} className="mt-2" value="" onChange={(e) => e.target.value && request(c, e.target.value as ClientStatus)} disabled={move.isPending}>
                          <option value="">Move to…</option>
                          {adminMoveTargets(c.status, CLIENT_STATUS_ORDER).map((t) => <option key={t} value={t}>{CLIENT_STATUS_LABEL[t]}</option>)}
                        </Select>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}

      <AsyncConfirm open={!!pending} onClose={() => setPending(null)} danger title="Mark this lead as lost?" confirmLabel="Mark as lost"
        message={pending ? `${pending.client.contact_person} will move to Lost. You can move them back later.` : undefined}
        onConfirm={async () => { if (pending) await doMove(pending.client, pending.to); }} />
    </>
  );
}
