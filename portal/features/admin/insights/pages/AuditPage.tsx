import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { DateRange } from '@/components/ui/DateRange';
import { Modal } from '@/components/ui/Modal';
import { SelectField, TextField } from '@/components/ui/FormField';
import { exportCsv } from '@/lib/export';
import { formatDateTime, istDateKey } from '@/lib/format';
import { useAdminAccess } from '../../AdminContext';
import { useAuditActors, useAuditLogs } from '../api';
import { AUDIT_ACTIONS, AUDIT_LIMIT, presetRange, validateAuditFilters, type AuditFilters } from '../logic';
import { auditCsvColumns, changedFields, humanize, redact } from '../logic2';
import { NoAccess } from '../parts';
import type { AuditRow } from '../types';

export default function AuditPage() {
  const { isSuperAdmin } = useAdminAccess();
  const [f, setF] = useState<AuditFilters>({ actor: '', table: '', action: '', range: presetRange(7) });
  const err = validateAuditFilters(f);
  const actors = useAuditActors();
  const q = useAuditLogs(f, isSuperAdmin && !err);
  const [open, setOpen] = useState<AuditRow | null>(null);
  const names = q.data?.names ?? {};
  const diff = useMemo(() => (open ? changedFields(open.old_data, open.new_data) : []), [open]);
  if (!isSuperAdmin) return <NoAccess>Only a super admin can read the audit log.</NoAccess>;

  const cols: Column<AuditRow>[] = [
    { key: 't', header: 'Time', primary: true, cell: (r) => formatDateTime(r.occurred_at), sortValue: (r) => r.occurred_at },
    { key: 'a', header: 'Actor', cell: (r) => (r.actor_id ? names[r.actor_id] ?? 'Unknown user' : 'System'), sortValue: (r) => (r.actor_id ? names[r.actor_id] ?? '' : '') },
    { key: 'x', header: 'Action', cell: (r) => r.action },
    { key: 'b', header: 'Table', hideOnMobile: true, cell: (r) => humanize(r.table_name), sortValue: (r) => r.table_name },
    { key: 'd', header: 'Details', cell: (r) => <Button size="sm" variant="secondary" onClick={() => setOpen(r)}>View change</Button> },
  ];
  const doExport = () => {
    if (!q.data) return;
    const safe = q.data.rows.map((r) => ({ ...r, old_data: redact(r.old_data), new_data: redact(r.new_data) }));
    exportCsv(`audit-log_${f.range.from}_to_${f.range.to}.csv`, auditCsvColumns(q.data.names), safe);
  };

  return (
    <>
      <PageHeader title="Audit Logs" description="Append-only record of changes. Sensitive values are masked."
        actions={<Button variant="secondary" icon={<Download className="h-4 w-4" aria-hidden />} onClick={doExport} disabled={!q.data?.rows.length}>Export CSV</Button>} />
      <div className="mb-4 grid gap-3 rounded-2xl border border-line bg-white p-4 md:grid-cols-4">
        <DateRange value={f.range} onChange={(range) => setF({ ...f, range })} error={err} max={istDateKey()} />
        <SelectField label="Actor" value={f.actor} onChange={(e) => setF({ ...f, actor: e.target.value })}>
          <option value="">Everyone</option>{(actors.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
        </SelectField>
        <SelectField label="Action" value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })}>
          <option value="">All actions</option>{AUDIT_ACTIONS.map((a) => <option key={a}>{a}</option>)}<option value="OTHER">Other</option>
        </SelectField>
        <TextField label="Table" value={f.table} onChange={(e) => setF({ ...f, table: e.target.value })} placeholder="e.g. commission_entries" />
      </div>
      {q.data?.truncated && <p role="status" className="mb-3 rounded-lg bg-warning-50 p-3 text-sm">Showing the latest {AUDIT_LIMIT} entries. Narrow the filters to see older ones.</p>}
      <Card><div className="p-4">
        <DataTable label="Audit log" columns={cols} rows={q.data?.rows} rowKey={(r) => String(r.id)} loading={!err && q.isPending} error={q.error} onRetry={() => void q.refetch()} pageSize={25}
          emptyTitle="No entries" emptyDescription="Nothing was recorded for these filters." />
      </div></Card>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `${open.action} on ${humanize(open.table_name)}` : ''} description={open ? formatDateTime(open.occurred_at) : undefined} size="lg">
        {diff.length === 0 ? <p className="text-sm text-ink-muted">No field-level difference was recorded.</p> : (
          <table className="w-full text-left text-sm"><caption className="sr-only">Changed fields</caption>
            <thead><tr><th scope="col" className="py-1 pr-2">Field</th><th scope="col" className="py-1 pr-2">Before</th><th scope="col" className="py-1">After</th></tr></thead>
            <tbody>{diff.map((d) => <tr key={d.field} className="border-t border-line/70 align-top"><th scope="row" className="py-1.5 pr-2 font-medium">{d.field}</th><td className="break-all py-1.5 pr-2">{String(JSON.stringify(d.before) ?? '')}</td><td className="break-all py-1.5">{String(JSON.stringify(d.after) ?? '')}</td></tr>)}</tbody></table>
        )}
      </Modal>
    </>
  );
}
