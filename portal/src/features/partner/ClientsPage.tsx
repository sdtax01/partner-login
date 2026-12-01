import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Input, Select } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { StatusPill } from '@/components/ui/Badge';
import { CLIENT_STATUS_LABEL, CLIENT_STATUS_ORDER, CLIENT_STATUS_TONE } from '@/lib/constants';
import { formatDateTime, formatInr, formatMobile } from '@/lib/format';
import type { Client } from '@/lib/types';
import { useClients, useServices } from './api';
import { LeadForm } from './LeadForm';
import { ClientDrawer } from './ClientDrawer';
import { useDebounce } from '@/hooks/useDebounce';

export function filterClients(list: Client[], q: string, status: string, service: string): Client[] {
  const needle = q.trim().toLowerCase();
  const digits = needle.replace(/\D/g, '');
  return list.filter((c) => {
    if (status && c.status !== status) return false;
    if (service && c.service_id !== service) return false;
    if (!needle) return true;
    return [c.contact_person, c.business_name, c.city, c.email].some((x) => x?.toLowerCase().includes(needle)) || (digits.length >= 3 && c.mobile_norm.includes(digits));
  });
}

export default function ClientsPage() {
  const nav = useNavigate();
  const { clientId } = useParams();
  const [sp, setSp] = useSearchParams();
  const clients = useClients();
  const services = useServices();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [service, setService] = useState('');
  const [busy, setBusy] = useState(false);
  const dq = useDebounce(q, 200);
  const adding = sp.get('new') === '1';
  const closeAdd = () => setSp((p) => { p.delete('new'); return p; }, { replace: true });

  const svcName = useMemo(() => new Map((services.data ?? []).map((s) => [s.id, s.name])), [services.data]);
  const rows = useMemo(() => filterClients(clients.data ?? [], dq, status, service), [clients.data, dq, status, service]);
  const filtered = !!(dq || status || service);

  const cols: Column<Client>[] = [
    { key: 'name', header: 'Client', primary: true, sortValue: (c) => c.contact_person, cell: (c) => (
      <button type="button" className="text-left font-semibold text-navy-900 underline-offset-2 hover:underline" onClick={() => nav(`/partner/clients/${c.id}`)}>
        {c.contact_person}{c.business_name && <span className="block text-sm font-normal text-ink-muted">{c.business_name}</span>}
      </button>) },
    { key: 'mobile', header: 'Mobile', cell: (c) => <span className="tabular">{formatMobile(c.mobile)}</span> },
    { key: 'service', header: 'Service', sortValue: (c) => svcName.get(c.service_id ?? '') ?? '', cell: (c) => svcName.get(c.service_id ?? '') ?? <span className="text-ink-muted">Not set</span> },
    { key: 'status', header: 'Status', sortValue: (c) => CLIENT_STATUS_ORDER.indexOf(c.status), cell: (c) => <StatusPill label={CLIENT_STATUS_LABEL[c.status]} tone={CLIENT_STATUS_TONE[c.status]} /> },
    { key: 'next', header: 'Next follow-up', sortValue: (c) => c.next_follow_up_at, cell: (c) => (c.next_follow_up_at ? formatDateTime(c.next_follow_up_at) : <span className="text-ink-muted">None</span>) },
    { key: 'value', header: 'Est. value', align: 'right', sortValue: (c) => c.est_value ?? -1, cell: (c) => formatInr(c.est_value), hideOnMobile: true },
  ];

  return (
    <>
      <PageHeader title="My Clients" description="Every lead and client you own. Ownership is protected: a contact can belong to only one partner."
        actions={<Button variant="gold" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setSp({ new: '1' })}>Add lead</Button>} />
      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-line p-4">
          <div className="relative min-w-[200px] flex-1">
            <label htmlFor="client-search" className="sr-only">Search clients</label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <Input id="client-search" type="search" className="pl-9" placeholder="Name, business, mobile, city" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div><label htmlFor="f-status" className="sr-only">Filter by status</label>
            <Select id="f-status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{CLIENT_STATUS_ORDER.map((s) => <option key={s} value={s}>{CLIENT_STATUS_LABEL[s]}</option>)}</Select></div>
          <div><label htmlFor="f-service" className="sr-only">Filter by service</label>
            <Select id="f-service" value={service} onChange={(e) => setService(e.target.value)}><option value="">All services</option>{services.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
          {filtered && <Button variant="ghost" onClick={() => { setQ(''); setStatus(''); setService(''); }}>Clear filters</Button>}
        </div>
        <p className="sr-only" role="status">{clients.isSuccess ? `${rows.length} clients shown` : ''}</p>
        <DataTable label="My clients" columns={cols} rows={clients.data ? rows : undefined} rowKey={(c) => c.id} loading={clients.isPending} error={clients.error} onRetry={() => void clients.refetch()}
          onRowActivate={(c) => nav(`/partner/clients/${c.id}`)} initialSort={{ key: 'name', dir: 'asc' }}
          emptyTitle={filtered ? 'No clients match these filters' : 'No clients yet'}
          emptyDescription={filtered ? 'Try a different search or clear the filters.' : 'Add your first lead to start building your pipeline.'}
          emptyAction={filtered ? undefined : <Button variant="gold" onClick={() => setSp({ new: '1' })}>Add your first lead</Button>} />
      </Card>

      <Modal open={adding} onClose={closeAdd} title="Add a lead" description="A contact can belong to only one partner. Duplicates are detected automatically." size="lg" dismissible={!busy}
        footer={<><Button variant="secondary" onClick={closeAdd} disabled={busy}>Cancel</Button><Button type="submit" form="lead-form" loading={busy}>Save lead</Button></>}>
        <LeadForm formId="lead-form" onBusyChange={setBusy} onCreated={(id) => { closeAdd(); nav(`/partner/clients/${id}`); }} />
      </Modal>

      <ClientDrawer clientId={clientId ?? null} clients={clients.data} loading={clients.isPending} onClose={() => nav('/partner/clients')} />
    </>
  );
}
