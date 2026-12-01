import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { rpc, select, supabase } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { useRealtimeInvalidate } from '@/hooks/useRealtime';
import { AsyncConfirm } from '../parts';

interface Enquiry { id: string; name: string; mobile: string; email: string | null; service_slug: string | null; message: string | null; status: 'new' | 'converted' | 'closed'; client_id: string | null; created_at: string }
const KEY = ['a', 'enquiries'] as const;
const TONE = { new: 'gold', converted: 'success', closed: 'neutral' } as const;
const LABEL = { new: 'New', converted: 'Converted to lead', closed: 'Closed' } as const;

export default function EnquiriesPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<'new' | 'converted' | 'closed'>('new');
  const [target, setTarget] = useState<{ row: Enquiry; action: 'convert' | 'close' } | null>(null);
  useRealtimeInvalidate('admin-enquiries', [{ table: 'website_enquiries', keys: [KEY] }]);
  const q = useQuery({ queryKey: KEY, queryFn: () => select<Enquiry[]>(supabase.from('website_enquiries').select('*').order('created_at', { ascending: false }).limit(1000)) });
  const act = useMutation({
    mutationFn: async (a: { id: string; action: 'convert' | 'close' }) => (a.action === 'convert'
      ? rpc<{ status: string; message?: string }>('convert_enquiry', { p_enquiry: a.id, p_partner: null })
      : select<unknown>(supabase.from('website_enquiries').update({ status: 'closed' }).eq('id', a.id).select('id').single())),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['a'] }),
  });
  const rows = (q.data ?? []).filter((r) => r.status === tab);
  const count = (s: Enquiry['status']) => (q.data ?? []).filter((r) => r.status === s).length;

  const cols: Column<Enquiry>[] = [
    { key: 'n', header: 'Name', primary: true, cell: (r) => <span className="font-medium">{r.name}</span>, sortValue: (r) => r.name },
    { key: 'm', header: 'Contact', cell: (r) => <><a className="underline" href={`tel:${r.mobile}`}>{r.mobile}</a>{r.email ? <span className="block text-xs text-ink-muted">{r.email}</span> : null}</> },
    { key: 's', header: 'Service', hideOnMobile: true, cell: (r) => r.service_slug ?? '—' },
    { key: 'g', header: 'Message', hideOnMobile: true, cell: (r) => <span className="line-clamp-2 max-w-xs">{r.message ?? ''}</span> },
    { key: 'd', header: 'Received', cell: (r) => formatDateTime(r.created_at), sortValue: (r) => r.created_at },
    { key: 't', header: 'Status', cell: (r) => <StatusPill label={LABEL[r.status]} tone={TONE[r.status]} /> },
    { key: 'a', header: 'Actions', cell: (r) => (r.status === 'new'
      ? <div className="flex gap-2"><Button size="sm" onClick={() => setTarget({ row: r, action: 'convert' })}>Create lead</Button><Button size="sm" variant="ghost" onClick={() => setTarget({ row: r, action: 'close' })}>Close</Button></div> : null) },
  ];

  return (
    <>
      <PageHeader title="Website Enquiries" description="People who used the enquiry form on the website. They stay here, separate from the CRM, until you create a lead (a direct Shree Digitax client with no partner). Duplicates of existing clients are not created." />
      <Tabs label="Enquiry status" value={tab} onChange={(v) => setTab(v as typeof tab)} tabs={(['new', 'converted', 'closed'] as const).map((s) => ({ id: s, label: LABEL[s], count: q.data ? count(s) : undefined }))} />
      <Card className="mt-4"><div className="p-4">
        <DataTable label="Website enquiries" columns={cols} rows={q.data ? rows : undefined} rowKey={(r) => r.id} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()} initialSort={{ key: 'd', dir: 'desc' }}
          emptyTitle={tab === 'new' ? 'No new enquiries' : 'Nothing here'} emptyDescription={tab === 'new' ? 'Enquiries appear when the website form is connected to the backend.' : undefined} />
      </div></Card>
      <AsyncConfirm open={!!target} onClose={() => setTarget(null)} title={target?.action === 'convert' ? 'Create a lead from this enquiry?' : 'Close this enquiry?'}
        confirmLabel={target?.action === 'convert' ? 'Create lead' : 'Close enquiry'} message={target ? `${target.row.name} · ${target.row.mobile}` : undefined}
        onConfirm={async () => {
          if (!target) return;
          const r = await act.mutateAsync({ id: target.row.id, action: target.action }).catch((e: unknown) => { throw new Error(errorMessage(e)); });
          if (target.action === 'convert') {
            const s = (r as { status?: string }).status;
            if (s === 'created') toast.success('Lead created in the CRM.'); else toast.error('No lead was created: this mobile or email already belongs to an existing client. Review the duplicate in CRM.');
          } else toast.success('Enquiry closed.');
        }} />
    </>
  );
}
