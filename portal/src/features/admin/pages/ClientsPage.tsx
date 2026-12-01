import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { Select } from '@/components/ui/FormField';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusPill, Badge } from '@/components/ui/Badge';
import { CLIENT_STATUS_LABEL, CLIENT_STATUS_ORDER, CLIENT_STATUS_TONE } from '@/lib/constants';
import { formatDate, formatMobile } from '@/lib/format';
import { useAdminClients, useAdminServices, useDuplicates, usePartners } from '../api';
import { EMPTY_CLIENT_FILTER, filterClients, partnerLabel, submittedSummary, type ClientFilter } from '../logic';
import { SearchBox } from '../parts';
import type { AdminClient, DuplicateFlag } from '../types';
import { ClientDrawer, DuplicateActions } from './ClientParts';

export default function ClientsPage() {
  const nav = useNavigate();
  const { clientId } = useParams();
  const clients = useAdminClients();
  const partners = usePartners();
  const services = useAdminServices();
  const dupes = useDuplicates();
  const [tab, setTab] = useState<'clients' | 'duplicates'>('clients');
  const [f, setF] = useState<ClientFilter>(EMPTY_CLIENT_FILTER);
  const set = <K extends keyof ClientFilter>(k: K, v: ClientFilter[K]) => setF((p) => ({ ...p, [k]: v }));
  const filtered = useMemo(() => filterClients(clients.data ?? [], f), [clients.data, f]);
  const open = (dupes.data ?? []).filter((d) => d.status === 'open');
  const selected = clients.data?.find((c) => c.id === clientId) ?? null;

  const cols: Column<AdminClient>[] = [
    { key: 'n', header: 'Client', primary: true, cell: (c) => <><span className="font-medium">{c.contact_person}</span>{c.business_name && <span className="block text-xs text-ink-muted">{c.business_name}</span>}</>, sortValue: (c) => c.contact_person },
    { key: 'm', header: 'Mobile', hideOnMobile: true, cell: (c) => formatMobile(c.mobile) },
    { key: 'p', header: 'Owner', cell: (c) => partnerLabel(c.partner), sortValue: (c) => c.partner?.profile?.full_name ?? '' },
    { key: 'sv', header: 'Service', hideOnMobile: true, cell: (c) => c.service?.name ?? '' },
    { key: 's', header: 'Stage', cell: (c) => <span className="flex flex-wrap gap-1"><StatusPill label={CLIENT_STATUS_LABEL[c.status]} tone={CLIENT_STATUS_TONE[c.status]} />{c.is_inactive && <Badge tone="warning">Inactive</Badge>}</span>, sortValue: (c) => CLIENT_STATUS_ORDER.indexOf(c.status) },
    { key: 'c', header: 'Added', hideOnMobile: true, cell: (c) => formatDate(c.created_at), sortValue: (c) => c.created_at },
  ];
  const dupCols: Column<DuplicateFlag>[] = [
    { key: 'e', header: 'Existing client', primary: true, cell: (d) => <><span className="font-medium">{d.existing?.contact_person ?? 'Unknown'}</span><span className="block text-xs text-ink-muted">{d.existing?.business_name}</span></>, sortValue: (d) => d.existing?.contact_person ?? '' },
    { key: 's', header: 'Submitted again', cell: (d) => submittedSummary(d.submitted) },
    { key: 'a', header: 'By partner', cell: (d) => partnerLabel(d.attempted) },
    { key: 'm', header: 'Matched on', hideOnMobile: true, cell: (d) => d.matched_on },
    { key: 'd', header: 'Flagged', hideOnMobile: true, cell: (d) => formatDate(d.created_at), sortValue: (d) => d.created_at },
    { key: 'st', header: 'Status', cell: (d) => <StatusPill label={d.status === 'open' ? 'Open' : d.status === 'dismissed' ? 'Dismissed' : d.status === 'reassigned' ? 'Reassigned' : 'Kept owner'} tone={d.status === 'open' ? 'warning' : 'neutral'} />, sortValue: (d) => d.status },
    { key: 'x', header: 'Actions', cell: (d) => <DuplicateActions flag={d} /> },
  ];

  return (
    <>
      <PageHeader title="CRM clients" description="Every client across all partners." />
      <Tabs className="mb-4" label="CRM sections" value={tab} onChange={(v) => setTab(v as typeof tab)} tabs={[{ id: 'clients', label: 'Clients', count: clients.data?.length }, { id: 'duplicates', label: 'Duplicate flags', count: dupes.data ? open.length : undefined }]} />

      {tab === 'clients' ? (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="sm:col-span-2 lg:col-span-1"><SearchBox value={f.q} onChange={(v) => set('q', v)} label="Search clients" placeholder="Name, business, mobile, city" /></div>
            <div><label className="sr-only" htmlFor="cf-status">Stage</label>
              <Select id="cf-status" value={f.status} onChange={(e) => set('status', e.target.value as ClientFilter['status'])}><option value="all">All stages</option>{CLIENT_STATUS_ORDER.map((s) => <option key={s} value={s}>{CLIENT_STATUS_LABEL[s]}</option>)}</Select></div>
            <div><label className="sr-only" htmlFor="cf-owner">Owner</label>
              <Select id="cf-owner" value={f.owner} onChange={(e) => set('owner', e.target.value)}><option value="all">All owners</option><option value="direct">Direct (no partner)</option>{(partners.data ?? []).map((p) => <option key={p.id} value={p.id}>{partnerLabel(p)}</option>)}</Select></div>
            <div><label className="sr-only" htmlFor="cf-service">Service</label>
              <Select id="cf-service" value={f.service} onChange={(e) => set('service', e.target.value)}><option value="all">All services</option>{(services.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
            <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={f.inactiveOnly} onChange={(e) => set('inactiveOnly', e.target.checked)} /> Inactive leads only</label>
          </div>
          <Card><div className="p-2 sm:p-4">
            <DataTable label="Clients" columns={cols} rows={clients.data ? filtered : undefined} rowKey={(c) => c.id} loading={clients.isPending} error={clients.error} onRetry={() => void clients.refetch()}
              onRowActivate={(c) => nav(`/admin/crm/${c.id}`)} initialSort={{ key: 'c', dir: 'desc' }}
              emptyTitle={clients.data && clients.data.length > 0 ? 'No clients match these filters' : 'No clients yet'} emptyDescription={clients.data && clients.data.length > 0 ? 'Clear a filter to see more.' : 'Leads added by partners will appear here.'} />
          </div></Card>
        </>
      ) : (
        <Card><div className="p-2 sm:p-4">
          <DataTable label="Duplicate flags" columns={dupCols} rows={dupes.data} rowKey={(d) => d.id} loading={dupes.isPending} error={dupes.error} onRetry={() => void dupes.refetch()}
            emptyTitle="No duplicate flags" emptyDescription="When a partner submits a client who already belongs to someone else, it is flagged here for you to resolve." />
        </div></Card>
      )}
      <ClientDrawer clientId={clientId ?? null} client={selected} loading={clients.isPending} onClose={() => nav('/admin/crm')} />
    </>
  );
}
