import { useMemo, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { GripVertical, Lock } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Select } from '@/components/ui/FormField';
import { StatusPill } from '@/components/ui/Badge';
import { ErrorBanner, EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { CLIENT_STATUS_LABEL, CLIENT_STATUS_ORDER, CLIENT_STATUS_TONE } from '@/lib/constants';
import { errorMessage } from '@/lib/errors';
import { formatInr } from '@/lib/format';
import { allowedTargets, canPartnerMove, groupByStatus, isAdminOnlyStatus } from '@/lib/kanban';
import type { Client, ClientStatus } from '@/lib/types';
import { pk, useClients, useMoveClient, useServices } from './api';
import { cn } from '@/lib/cn';

const LOCK_NOTE = 'Onboarding is approved by Shree Digitax.';

export default function LeadsPage() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const clients = useClients();
  const services = useServices();
  const move = useMoveClient();
  const [view, setView] = useState('board');
  const [pending, setPending] = useState<Record<string, ClientStatus>>({});
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<ClientStatus | null>(null);
  const [announce, setAnnounce] = useState('');

  const svc = useMemo(() => new Map((services.data ?? []).map((s) => [s.id, s.name])), [services.data]);
  const list = useMemo(() => (clients.data ?? []).map((c) => (pending[c.id] ? { ...c, status: pending[c.id]! } : c)), [clients.data, pending]);
  const groups = useMemo(() => groupByStatus(list), [list]);

  const doMove = (id: string, to: ClientStatus) => {
    const c = list.find((x) => x.id === id);
    if (!c) return;
    if (!canPartnerMove(c.status, to)) {
      if (c.status !== to) toast.info(LOCK_NOTE + ' Only partner-managed stages can be used here.');
      return;
    }
    const prev = c.status;
    setPending((p) => ({ ...p, [id]: to }));
    setAnnounce(`${c.contact_person} moved to ${CLIENT_STATUS_LABEL[to]}`);
    move.mutate({ id, status: to }, {
      onSuccess: (row) => {
        qc.setQueryData<Client[]>(pk.clients, (old) => old?.map((x) => (x.id === id ? { ...x, ...row } : x)));
        setPending(({ [id]: _drop, ...rest }) => rest);
      },
      onError: (e) => {
        setPending(({ [id]: _drop, ...rest }) => rest); // rollback
        setAnnounce(`Move failed. ${c.contact_person} is back in ${CLIENT_STATUS_LABEL[prev]}`);
        toast.error(errorMessage(e));
      },
    });
  };

  const onDrop = (e: DragEvent, to: ClientStatus) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || dragId;
    setOver(null); setDragId(null);
    if (id) doMove(id, to);
  };

  const MoveSelect = ({ c }: { c: Client }) => isAdminOnlyStatus(c.status) ? (
    <p className="flex items-center gap-1.5 text-xs text-ink-muted"><Lock className="h-3.5 w-3.5 text-gold-700" aria-hidden /> {LOCK_NOTE}</p>
  ) : (
    <>
      <label htmlFor={`mv-${c.id}`} className="sr-only">Move {c.contact_person} to</label>
      <Select id={`mv-${c.id}`} className="!min-h-[44px] text-sm" value="" onChange={(e) => e.target.value && doMove(c.id, e.target.value as ClientStatus)}>
        <option value="">Move to…</option>
        {allowedTargets(c.status).map((s) => <option key={s} value={s}>{CLIENT_STATUS_LABEL[s]}</option>)}
      </Select>
    </>
  );

  const cols: Column<Client>[] = [
    { key: 'name', header: 'Client', primary: true, sortValue: (c) => c.contact_person, cell: (c) => <button type="button" className="text-left font-semibold underline-offset-2 hover:underline" onClick={() => nav(`/partner/clients/${c.id}`)}>{c.contact_person}{c.business_name && <span className="block text-sm font-normal text-ink-muted">{c.business_name}</span>}</button> },
    { key: 'service', header: 'Service', cell: (c) => svc.get(c.service_id ?? '') ?? '—' },
    { key: 'status', header: 'Stage', sortValue: (c) => CLIENT_STATUS_ORDER.indexOf(c.status), cell: (c) => <StatusPill label={CLIENT_STATUS_LABEL[c.status]} tone={CLIENT_STATUS_TONE[c.status]} /> },
    { key: 'move', header: 'Move to', cell: (c) => <MoveSelect c={c} /> },
  ];

  return (
    <>
      <PageHeader title="Lead Management" description="Move leads through your pipeline. Drag a card to another stage, or use the Move to… menu on each card (works with a keyboard and screen readers)."
        actions={<Tabs label="Lead view" value={view} onChange={setView} tabs={[{ id: 'board', label: 'Board' }, { id: 'table', label: 'Table' }]} />} />
      <p role="status" aria-live="polite" className="sr-only">{announce}</p>
      {clients.isError && <div className="mb-4"><ErrorBanner error={clients.error} onRetry={() => void clients.refetch()} /></div>}

      {view === 'table' ? (
        <Card><DataTable label="Leads" columns={cols} rows={clients.data ? list : undefined} rowKey={(c) => c.id} loading={clients.isPending} error={clients.error} onRetry={() => void clients.refetch()} pageSize={15}
          emptyTitle="No leads yet" emptyDescription="Add leads from My Clients to see them here." /></Card>
      ) : clients.isPending ? (
        <div aria-busy="true" className="flex gap-4 overflow-hidden"><span role="status" className="sr-only">Loading board</span>{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-72 w-72 shrink-0" />)}</div>
      ) : list.length === 0 ? (
        <Card><EmptyState title="Your board is empty" description="Add your first lead from My Clients and it will appear in New Lead." /></Card>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6" tabIndex={0} role="region" aria-label="Lead pipeline board">
          <div className="flex min-w-max gap-4">
            {CLIENT_STATUS_ORDER.map((s) => {
              const items = groups[s];
              const locked = isAdminOnlyStatus(s);
              return (
                <section key={s} aria-labelledby={`col-${s}`}
                  onDragOver={(e) => { if (dragId) { e.preventDefault(); setOver(s); } }} onDragLeave={() => setOver((o) => (o === s ? null : o))} onDrop={(e) => onDrop(e, s)}
                  className={cn('flex w-72 shrink-0 flex-col rounded-2xl border bg-ivory-100/70 p-3 transition-colors', over === s ? (locked ? 'border-danger-600 bg-danger-50' : 'border-gold-500 bg-gold-50') : 'border-line')}>
                  <h2 id={`col-${s}`} className="mb-3 flex items-center justify-between font-sans text-sm font-semibold">
                    <span className="flex items-center gap-1.5">{locked && <Lock className="h-3.5 w-3.5 text-gold-700" aria-label="Managed by Shree Digitax" />}{CLIENT_STATUS_LABEL[s]}</span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs text-ink-soft ring-1 ring-line">{items.length}</span>
                  </h2>
                  {locked && <p className="mb-2 text-xs text-ink-muted">{LOCK_NOTE}</p>}
                  <ul className="space-y-2.5">
                    {items.map((c) => (
                      <li key={c.id} draggable={!locked} onDragStart={(e) => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; setDragId(c.id); }} onDragEnd={() => { setDragId(null); setOver(null); }}
                        className={cn('rounded-xl border border-line bg-white p-3 shadow-card', !locked && 'cursor-grab active:cursor-grabbing', dragId === c.id && 'opacity-50')}>
                        <div className="flex items-start gap-2">
                          {!locked && <GripVertical aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-navy-300" />}
                          <div className="min-w-0 flex-1">
                            <button type="button" onClick={() => nav(`/partner/clients/${c.id}`)} className="block w-full text-left text-sm font-semibold hover:underline">{c.contact_person}</button>
                            {c.business_name && <p className="text-xs text-ink-muted">{c.business_name}</p>}
                            <p className="mt-1 text-xs text-ink-soft">{svc.get(c.service_id ?? '') ?? 'Service not set'}{c.est_value ? ` · ${formatInr(c.est_value, { compact: true })}` : ''}</p>
                          </div>
                        </div>
                        <div className="mt-2.5"><MoveSelect c={c} /></div>
                      </li>
                    ))}
                    {items.length === 0 && <li className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-xs text-ink-muted">No leads in this stage</li>}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
