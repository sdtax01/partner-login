import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/FormField';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/Badge';
import { formatDate } from '@/lib/format';
import { useAdminAccess } from '../AdminContext';
import { usePartners, useStaff } from '../api';
import { SearchBox } from '../parts';
import type { PartnerRow } from '../types';
import { CreateAccountModal, PartnerDrawer, StaffPanel } from './NetworkParts';

export default function NetworkPage() {
  const nav = useNavigate();
  const { partnerId } = useParams();
  const { isSuperAdmin } = useAdminAccess();
  const q = usePartners();
  const staff = useStaff(isSuperAdmin);
  const [tab, setTab] = useState<'partners' | 'staff'>('partners');
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'suspended'>('all');
  const [creating, setCreating] = useState(false);

  const filtered = useMemo(() => {
    const t = text.trim().toLowerCase();
    return (q.data ?? []).filter((p) => (status === 'all' || p.status === status)
      && (!t || [p.profile?.full_name, p.partner_code, p.city, p.profile?.email].some((v) => v?.toLowerCase().includes(t)) || (t.length >= 3 && (p.profile?.mobile ?? '').includes(t))));
  }, [q.data, text, status]);

  const cols: Column<PartnerRow>[] = [
    { key: 'n', header: 'Partner', primary: true, cell: (p) => <><span className="font-medium">{p.profile?.full_name ?? 'Unnamed'}</span><span className="block text-xs text-ink-muted">{p.partner_code}</span></>, sortValue: (p) => p.profile?.full_name ?? '' },
    { key: 'c', header: 'City', cell: (p) => p.city, sortValue: (p) => p.city ?? '' },
    { key: 'j', header: 'Joined', cell: (p) => formatDate(p.joined_at), sortValue: (p) => p.joined_at },
    { key: 's', header: 'Status', cell: (p) => <StatusPill label={p.status === 'active' ? 'Active' : 'Suspended'} tone={p.status === 'active' ? 'success' : 'danger'} />, sortValue: (p) => p.status },
  ];
  const selected = q.data?.find((p) => p.id === partnerId) ?? null;

  return (
    <>
      <PageHeader title="Partner network" description="Partners, their agreements and clients."
        actions={isSuperAdmin && tab === 'partners' ? <Button icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setCreating(true)}>Add partner</Button> : undefined} />
      {isSuperAdmin && <Tabs className="mb-4" label="Network sections" value={tab} onChange={(v) => setTab(v as 'partners' | 'staff')} tabs={[{ id: 'partners', label: 'Partners', count: q.data?.length }, { id: 'staff', label: 'Staff and permissions', count: staff.data?.length }]} />}

      {tab === 'partners' ? (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchBox value={text} onChange={setText} label="Search partners" placeholder="Name, code, city, email or mobile" />
            <div className="sm:w-48"><label className="sr-only" htmlFor="pn-status">Status</label>
              <Select id="pn-status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></Select></div>
          </div>
          <Card><div className="p-2 sm:p-4">
            <DataTable label="Partners" columns={cols} rows={q.data ? filtered : undefined} rowKey={(p) => p.id} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}
              onRowActivate={(p) => nav(`/admin/partners/${p.id}`)} initialSort={{ key: 'j', dir: 'desc' }}
              emptyTitle={q.data && q.data.length > 0 ? 'No partners match' : 'No partners yet'} emptyDescription={q.data && q.data.length > 0 ? 'Try a different search or status.' : 'Approve an application or add a partner to get started.'} />
          </div></Card>
        </>
      ) : <Card><div className="p-2 sm:p-4"><StaffPanel rows={staff.data} loading={staff.isPending} error={staff.error} onRetry={() => void staff.refetch()} /></div></Card>}

      <PartnerDrawer partnerId={partnerId ?? null} partner={selected} loading={q.isPending} onClose={() => nav('/admin/partners')} />
      <CreateAccountModal kind="partner" open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
