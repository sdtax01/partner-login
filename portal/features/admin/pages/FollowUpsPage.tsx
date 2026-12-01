import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/Badge';
import { SelectField, TextareaField } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import { FOLLOWUP_KIND_LABEL, OUTCOME_LABEL, OUTCOMES, type Tone } from '@/lib/constants';
import { AppError } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { useNow } from '@/hooks/useNow';
import type { FollowUpOutcome } from '@/lib/types';
import { useAdminAccess } from '../AdminContext';
import { useAdminFollowUps, useCompleteFollowUp, useEscalateHours } from '../api';
import { FOLLOWUP_FILTER_LABEL, filterFollowUps, followUpState, FOLLOWUP_STATE_LABEL, partnerLabel, type FollowUpFilter, type FollowUpState } from '../logic';
import { AsyncConfirm, SearchBox } from '../parts';
import type { AdminFollowUp } from '../types';

const TONE: Record<FollowUpState, Tone> = { done: 'success', cancelled: 'neutral', upcoming: 'info', due_today: 'gold', overdue: 'danger', escalated: 'danger' };
const FILTERS: FollowUpFilter[] = ['open', 'attention', 'escalated', 'done', 'all'];

export default function FollowUpsPage() {
  const q = useAdminFollowUps();
  const hours = useEscalateHours();
  const now = useNow(60_000);
  const { can } = useAdminAccess();
  const toast = useToast();
  const complete = useCompleteFollowUp();
  const [filter, setFilter] = useState<FollowUpFilter>('attention');
  const [text, setText] = useState('');
  const [target, setTarget] = useState<AdminFollowUp | null>(null);
  const [outcome, setOutcome] = useState('');
  const [notes, setNotes] = useState('');
  const esc = hours.data ?? null;

  const base = useMemo(() => {
    const t = text.trim().toLowerCase();
    return (q.data ?? []).filter((r) => !t || [r.client?.contact_person, r.client?.business_name, r.title, r.partner?.profile?.full_name, r.partner?.partner_code].some((v) => v?.toLowerCase().includes(t)));
  }, [q.data, text]);
  const rows = useMemo(() => filterFollowUps(base, filter, now, esc), [base, filter, now, esc]);
  const count = (f: FollowUpFilter) => filterFollowUps(q.data ?? [], f, now, esc).length;

  const cols: Column<AdminFollowUp>[] = [
    { key: 'c', header: 'Client', primary: true, cell: (r) => (r.client ? (can('crm') ? <Link className="font-medium underline" to={`/admin/crm/${r.client.id}`}>{r.client.contact_person}</Link> : <span className="font-medium">{r.client.contact_person}</span>) : 'Unknown'), sortValue: (r) => r.client?.contact_person ?? '' },
    { key: 't', header: 'Task', cell: (r) => <>{FOLLOWUP_KIND_LABEL[r.kind]}{r.title ? ` · ${r.title}` : ''}</> },
    { key: 'p', header: 'Owner', hideOnMobile: true, cell: (r) => partnerLabel(r.partner), sortValue: (r) => r.partner?.profile?.full_name ?? '' },
    { key: 'd', header: 'Due', cell: (r) => formatDateTime(r.due_at), sortValue: (r) => r.due_at },
    { key: 's', header: 'State', cell: (r) => { const s = followUpState(r, now, esc); return <StatusPill label={FOLLOWUP_STATE_LABEL[s]} tone={TONE[s]} />; }, sortValue: (r) => r.due_at },
    { key: 'a', header: 'Action', cell: (r) => (r.status === 'pending' ? <Button size="sm" variant="secondary" icon={<CheckCircle2 className="h-4 w-4" aria-hidden />} onClick={() => { setTarget(r); setOutcome(''); setNotes(''); }}>Complete</Button> : <span className="text-xs text-ink-muted">{r.outcome ? OUTCOME_LABEL[r.outcome] : ''}</span>) },
  ];

  return (
    <>
      <PageHeader title="Follow-ups" description={esc ? `All follow-up tasks. Overdue by ${esc} hours or more counts as escalated.` : 'All follow-up tasks across partners.'} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs label="Follow-up filter" value={filter} onChange={(v) => setFilter(v as FollowUpFilter)} tabs={FILTERS.map((f) => ({ id: f, label: FOLLOWUP_FILTER_LABEL[f], count: q.data ? count(f) : undefined }))} />
        <SearchBox value={text} onChange={setText} label="Search follow-ups" placeholder="Client, partner or task" />
      </div>
      <Card><div className="p-2 sm:p-4">
        <DataTable label="Follow-ups" columns={cols} rows={q.data ? rows : undefined} rowKey={(r) => r.id} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()} initialSort={{ key: 'd', dir: 'asc' }}
          emptyTitle={filter === 'attention' ? 'Nothing overdue' : 'No follow-ups here'} emptyDescription={filter === 'attention' ? 'All follow-ups are on schedule.' : 'Try another filter.'} />
      </div></Card>

      <AsyncConfirm open={!!target} onClose={() => setTarget(null)} title="Complete this follow-up?" confirmLabel="Mark complete"
        message={target ? `${target.client?.contact_person ?? 'Client'} · ${FOLLOWUP_KIND_LABEL[target.kind]}. The outcome can move the client to the next stage.` : undefined}
        onConfirm={async () => {
          if (!target) return;
          if (!outcome) throw new AppError('Choose the outcome of this follow-up.', 'validation');
          await complete.mutateAsync({ id: target.id, outcome: outcome as FollowUpOutcome, notes }); toast.success('Follow-up completed.');
        }}>
        <SelectField label="Outcome" required value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          <option value="">Choose…</option>{OUTCOMES.map((o) => <option key={o} value={o}>{OUTCOME_LABEL[o]}</option>)}
        </SelectField>
        <TextareaField label="Notes (optional)" rows={2} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
      </AsyncConfirm>
    </>
  );
}
