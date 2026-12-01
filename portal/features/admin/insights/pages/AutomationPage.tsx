import { useState } from 'react';
import { MessageCircle, Play, RotateCcw, Save } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatCard } from '@/components/ui/StatCard';
import { Tabs, TabPanel } from '@/components/ui/Tabs';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { TextField, SelectField } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errors';
import { formatDateTime, formatNumber, formatRelative } from '@/lib/format';
import type { Tone } from '@/lib/constants';
import { AsyncConfirm } from '../../parts';
import { useAdminAccess } from '../../AdminContext';
import { useExecutions, useOutbox, useRetryExecution, useRules, useRunNow, useSetRule, useTemplates, useWhatsApp } from '../api';
import { canRetry, describeInterval, maskRecipient, OUTBOX_STATUS_LABEL, retryBlockedReason, ruleActions, runResultError, summariseRun, validateInterval, WA_STATUS_LABEL } from '../logic';
import { humanize } from '../logic2';
import { NoAccess, QBlock, Section, Switch } from '../parts';
import { OUTBOX_STATUSES, WA_STATUSES, type AutomationExecution, type AutomationRule, type ExecStatus, type MessageTemplate, type OutboxRow, type OutboxStatus, type WaReminder, type WaStatus } from '../types';

type TabId = 'rules' | 'runs' | 'outbox' | 'templates' | 'whatsapp';
const EXEC_TONE: Record<ExecStatus, Tone> = { running: 'info', success: 'success', failed: 'danger', skipped: 'neutral' };
const EXEC_LABEL: Record<ExecStatus, string> = { running: 'Running', success: 'Succeeded', failed: 'Failed', skipped: 'Skipped' };
const OUTBOX_TONE: Record<OutboxStatus, Tone> = { queued: 'neutral', sending: 'info', sent: 'success', delivered: 'success', failed: 'warning', dead: 'danger' };
const WA_TONE: Record<WaStatus, Tone> = { scheduled: 'neutral', due: 'gold', opened: 'info', sent: 'success', delivered: 'success', failed: 'danger', cancelled: 'neutral' };
const TPL_TONE: Record<MessageTemplate['status'], Tone> = { draft: 'neutral', approved: 'success', disabled: 'danger' };

export default function AutomationPage() {
  const { can } = useAdminAccess();
  const [tab, setTab] = useState<TabId>('rules');
  if (!can('automation')) return <><PageHeader title="Automation" /><NoAccess /></>;
  const tabs: Array<{ id: TabId; label: string }> = [
    { id: 'rules', label: 'Rules' }, { id: 'runs', label: 'Run history' }, { id: 'outbox', label: 'Message outbox' }, { id: 'templates', label: 'Templates' }, { id: 'whatsapp', label: 'WhatsApp reminders' },
  ];
  return (
    <>
      <PageHeader title="Automation" eyebrow="Insights" description="Scheduled and event-driven jobs, what they did, and the status of messages they queued. Statuses come from database records only." />
      <Tabs label="Automation sections" value={tab} onChange={(v) => setTab(v as TabId)} tabs={tabs} />
      <TabPanel label={tabs.find((t) => t.id === tab)!.label}>
        {tab === 'rules' ? <RulesTab /> : tab === 'runs' ? <RunsTab /> : tab === 'outbox' ? <OutboxTab /> : tab === 'templates' ? <TemplatesTab /> : <WhatsAppTab />}
      </TabPanel>
    </>
  );
}

/* ------------------------------------------------------------------ rules */
function RulesTab() {
  const q = useRules();
  return (
    <QBlock query={q} label="automation rules" rows={3} isEmpty={(r) => r.length === 0} empty={<Card><EmptyState title="No automation rules" description="No rules are configured in the database." /></Card>}>
      {(rules) => <ul aria-label="Automation rules" className="grid gap-3 lg:grid-cols-2">{rules.map((r) => <li key={r.code}><RuleCard rule={r} /></li>)}</ul>}
    </QBlock>
  );
}

function RuleCard({ rule }: { rule: AutomationRule }) {
  const toast = useToast();
  const setRule = useSetRule();
  const runNow = useRunNow();
  const [interval, setInterval_] = useState(String(rule.interval_minutes ?? ''));
  const [intervalErr, setIntervalErr] = useState<string | null>(null);
  const [confirmRun, setConfirmRun] = useState(false);
  const isSchedule = rule.trigger_type === 'schedule';
  const dirty = isSchedule && interval.trim() !== String(rule.interval_minutes ?? '');

  const toggle = (enabled: boolean) => setRule.mutate({ code: rule.code, enabled }, {
    onSuccess: () => toast.success(`${rule.name} switched ${enabled ? 'on' : 'off'}.`), onError: (e) => toast.error(errorMessage(e)),
  });
  const saveInterval = () => {
    const v = validateInterval(interval);
    if (!v.ok) { setIntervalErr(v.error); return; }
    setIntervalErr(null);
    setRule.mutate({ code: rule.code, enabled: rule.enabled, interval: v.value }, { onSuccess: () => toast.success('Interval saved.'), onError: (e) => toast.error(errorMessage(e)) });
  };

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif text-lg font-semibold">{rule.name}</h3>
          {rule.description && <p className="mt-0.5 text-sm text-ink-muted">{rule.description}</p>}
        </div>
        <Switch checked={rule.enabled} onChange={toggle} label={`${rule.name} enabled`} busy={setRule.isPending} />
      </div>
      <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-x-2 gap-y-1 text-sm">
        <dt className="text-ink-muted">Trigger</dt><dd>{isSchedule ? `Schedule · ${describeInterval(rule.interval_minutes)}` : `Event · ${humanize(rule.trigger_event)}`}</dd>
        <dt className="text-ink-muted">Does</dt><dd>{ruleActions(rule.actions).join(', ') || 'Not described'}</dd>
        <dt className="text-ink-muted">Last run</dt><dd>{isSchedule ? (rule.last_run_at ? `${formatDateTime(rule.last_run_at)} (${formatRelative(rule.last_run_at)})` : 'Never run') : 'Runs when the event happens'}</dd>
      </dl>
      {isSchedule && (
        <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); saveInterval(); }} noValidate>
          <TextField label="Interval (minutes)" inputMode="numeric" value={interval} onChange={(e) => setInterval_(e.target.value)} error={intervalErr} wrapperClassName="w-40" hint="1 to 10080" />
          <Button type="submit" size="sm" variant="secondary" disabled={!dirty} loading={setRule.isPending} icon={<Save className="h-4 w-4" aria-hidden />}>Save interval</Button>
          <Button size="sm" variant="secondary" onClick={() => setConfirmRun(true)} icon={<Play className="h-4 w-4" aria-hidden />}>Run now</Button>
        </form>
      )}
      <AsyncConfirm open={confirmRun} onClose={() => setConfirmRun(false)} title={`Run "${rule.name}" now?`} confirmLabel="Run now"
        message="This runs the job immediately, even if the rule is switched off, and may create notifications or queue messages. The run is recorded in Run history."
        onConfirm={async () => {
          const res = await runNow.mutateAsync(rule.code);
          const err = runResultError(res);
          if (err) throw new Error(err);
          toast.success(summariseRun(res));
        }} />
    </Card>
  );
}

/* ------------------------------------------------------------------ executions */
function RunsTab() {
  const [status, setStatus] = useState<ExecStatus | 'all'>('all');
  const q = useExecutions(status);
  const rules = useRules();
  const retry = useRetryExecution();
  const toast = useToast();
  const [target, setTarget] = useState<AutomationExecution | null>(null);
  const ruleList = rules.data ?? [];
  const nameOf = (code: string) => ruleList.find((r) => r.code === code)?.name ?? code;

  const cols: Column<AutomationExecution>[] = [
    { key: 'w', header: 'Started', primary: true, cell: (e) => formatDateTime(e.started_at), sortValue: (e) => e.started_at },
    { key: 'r', header: 'Rule', cell: (e) => nameOf(e.rule_code), sortValue: (e) => nameOf(e.rule_code) },
    { key: 's', header: 'Result', cell: (e) => <StatusPill label={EXEC_LABEL[e.status]} tone={EXEC_TONE[e.status]} />, sortValue: (e) => e.status },
    { key: 'a', header: 'Attempts', align: 'right', hideOnMobile: true, cell: (e) => e.attempts, sortValue: (e) => e.attempts },
    { key: 'f', header: 'Finished', hideOnMobile: true, cell: (e) => (e.finished_at ? formatDateTime(e.finished_at) : '—') },
    { key: 'd', header: 'Detail', cell: (e) => <ExecDetail e={e} /> },
    {
      key: 'x', header: 'Action', cell: (e) => {
        if (e.status !== 'failed') return null;
        if (!rules.data) return <span className="text-xs text-ink-muted">Loading rules…</span>;
        const reason = retryBlockedReason(e, ruleList);
        return canRetry(e, ruleList)
          ? <Button size="sm" variant="secondary" icon={<RotateCcw className="h-4 w-4" aria-hidden />} onClick={() => setTarget(e)}>Retry</Button>
          : <span className="text-xs text-ink-muted">{reason}</span>;
      },
    },
  ];

  return (
    <Section title="Run history" description="The latest 200 runs, newest first. Only failed scheduled runs can be retried, up to 3 attempts."
      action={<SelectField label="Result" value={status} onChange={(e) => setStatus(e.target.value as ExecStatus | 'all')} wrapperClassName="w-44">
        <option value="all">All results</option>{(Object.keys(EXEC_LABEL) as ExecStatus[]).map((s) => <option key={s} value={s}>{EXEC_LABEL[s]}</option>)}
      </SelectField>}>
      <DataTable label="Automation runs" columns={cols} rows={q.data} rowKey={(e) => String(e.id)} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}
        initialSort={{ key: 'w', dir: 'desc' }} emptyTitle={status === 'all' ? 'No runs recorded yet' : `No ${EXEC_LABEL[status].toLowerCase()} runs`} emptyDescription="Runs appear here once a rule has been triggered." />
      <AsyncConfirm open={!!target} onClose={() => setTarget(null)} title="Retry this run?" confirmLabel="Retry run"
        message={target ? `${nameOf(target.rule_code)} failed at ${formatDateTime(target.started_at)} (attempt ${target.attempts} of 3). The job will run again now.` : undefined}
        onConfirm={async () => {
          if (!target) return;
          const res = await retry.mutateAsync(target.id);
          const err = runResultError(res);
          if (err) throw new Error(err);
          toast.success(summariseRun(res));
        }} />
    </Section>
  );
}

function ExecDetail({ e }: { e: AutomationExecution }) {
  if (e.error) return <span className="break-words text-danger-700">{e.error}</span>;
  const d = e.detail;
  if (d && typeof d === 'object' && !Array.isArray(d)) {
    const bits = Object.entries(d as Record<string, unknown>).filter(([, v]) => ['number', 'string', 'boolean'].includes(typeof v)).slice(0, 4).map(([k, v]) => `${humanize(k)}: ${String(v)}`);
    if (bits.length) return <span className="break-words text-ink-soft">{bits.join(', ')}</span>;
  }
  return <span className="text-ink-muted">—</span>;
}

/* ------------------------------------------------------------------ outbox */
function OutboxTab() {
  const q = useOutbox();
  const cols: Column<OutboxRow>[] = [
    { key: 'c', header: 'Created', primary: true, cell: (r) => formatDateTime(r.created_at), sortValue: (r) => r.created_at },
    { key: 'ch', header: 'Channel', cell: (r) => humanize(r.channel), sortValue: (r) => r.channel },
    { key: 'r', header: 'Recipient', hideOnMobile: true, cell: (r) => maskRecipient(r.recipient) },
    { key: 't', header: 'Template', hideOnMobile: true, cell: (r) => humanize(r.template), sortValue: (r) => r.template },
    { key: 's', header: 'Status', cell: (r) => <StatusPill label={OUTBOX_STATUS_LABEL[r.status]} tone={OUTBOX_TONE[r.status]} />, sortValue: (r) => r.status },
    { key: 'a', header: 'Attempts', align: 'right', hideOnMobile: true, cell: (r) => `${r.attempts} of ${r.max_attempts}`, sortValue: (r) => r.attempts },
    { key: 'e', header: 'Last error', cell: (r) => (r.last_error ? <span className="break-words text-danger-700">{r.last_error}</span> : '—') },
  ];
  return (
    <div className="space-y-4">
      <section aria-label="Outbox totals" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {OUTBOX_STATUSES.map((s) => <StatCard key={s} label={OUTBOX_STATUS_LABEL[s]} value={q.data ? formatNumber(q.data.counts[s]) : '—'} loading={q.isPending} tone={(s === 'dead' || s === 'failed') && (q.data?.counts[s] ?? 0) > 0 ? 'danger' : 'default'} />)}
      </section>
      <Section title="Recent messages" description="Read-only. The newest 100 queued messages; totals above cover every message. Messages are sent by a background worker, not from this page.">
        <DataTable label="Message outbox" columns={cols} rows={q.data?.rows} rowKey={(r) => r.id} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}
          initialSort={{ key: 'c', dir: 'desc' }} emptyTitle="The outbox is empty" emptyDescription="No messages have been queued yet." />
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ templates */
function TemplatesTab() {
  const q = useTemplates();
  const cols: Column<MessageTemplate>[] = [
    { key: 'n', header: 'Template', primary: true, cell: (t) => <span className="font-medium">{t.name}</span>, sortValue: (t) => t.name },
    { key: 'c', header: 'Category', hideOnMobile: true, cell: (t) => humanize(t.category), sortValue: (t) => t.category },
    { key: 's', header: 'Status', cell: (t) => <StatusPill label={humanize(t.status)} tone={TPL_TONE[t.status]} />, sortValue: (t) => t.status },
    { key: 'b', header: 'Message text', cell: (t) => <span className="line-clamp-2 break-words text-ink-soft">{t.body}</span> },
    { key: 'a', header: 'Approved', hideOnMobile: true, cell: (t) => (t.approved_at ? formatDateTime(t.approved_at) : 'Not approved') },
  ];
  return (
    <Section title="Message templates" description="Only approved templates can be used for WhatsApp reminders. Templates are edited by staff with CRM access.">
      <DataTable label="Message templates" columns={cols} rows={q.data} rowKey={(t) => t.id} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}
        emptyTitle="No templates" emptyDescription="No message templates exist yet." />
    </Section>
  );
}

/* ------------------------------------------------------------------ WhatsApp */
function WhatsAppTab() {
  const { can } = useAdminAccess();
  const allowed = can('crm');
  const q = useWhatsApp();
  if (!allowed) {
    return <NoAccess title="WhatsApp reminders are visible to CRM staff">Reminders belong to clients and partners, so the database only shows them to staff with the CRM module.</NoAccess>;
  }
  const counts = q.data?.counts;
  const providerConfirmed = (counts?.sent ?? 0) + (counts?.delivered ?? 0);
  const cols: Column<WaReminder>[] = [
    { key: 'w', header: 'Scheduled for', primary: true, cell: (r) => formatDateTime(r.scheduled_for), sortValue: (r) => r.scheduled_for },
    { key: 'c', header: 'Client', cell: (r) => r.client?.contact_person ?? 'Unknown', sortValue: (r) => r.client?.contact_person ?? '' },
    { key: 'ch', header: 'Mode', hideOnMobile: true, cell: (r) => (r.channel === 'api' ? 'Business API' : 'Click to chat') },
    { key: 's', header: 'Status', cell: (r) => <StatusPill label={WA_STATUS_LABEL[r.status]} tone={WA_TONE[r.status]} />, sortValue: (r) => r.status },
    { key: 't', header: 'Recorded at', hideOnMobile: true, cell: (r) => (r.delivered_at ? `Delivered ${formatDateTime(r.delivered_at)}` : r.sent_at ? `Sent ${formatDateTime(r.sent_at)}` : r.opened_at ? `Opened ${formatDateTime(r.opened_at)}` : '—') },
    { key: 'f', header: 'Failure', hideOnMobile: true, cell: (r) => (r.failure_reason ? <span className="text-danger-700">{r.failure_reason}</span> : '—') },
  ];
  return (
    <div className="space-y-4">
      <section aria-label="WhatsApp reminder totals" className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {WA_STATUSES.map((s) => <StatCard key={s} label={s === 'opened' ? 'Chat opened' : humanize(s)} value={counts ? formatNumber(counts[s]) : '—'} loading={q.isPending} tone={s === 'failed' && (counts?.[s] ?? 0) > 0 ? 'danger' : 'default'} />)}
      </section>
      <Card className="flex items-start gap-3 p-4 text-sm text-ink-soft">
        <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-navy-700" aria-hidden />
        <p>
          &quot;Chat opened&quot; means a partner opened WhatsApp from the portal. It does <strong>not</strong> mean the message was sent. Sent and Delivered appear only when the WhatsApp Business provider reported them and the system recorded it.
          {q.data && providerConfirmed === 0 && ' No provider confirmations have been recorded, so no reminder is shown as sent or delivered.'}
        </p>
      </Card>
      <Section title="Recent reminders" description="The newest 100 reminders. Totals above cover all reminders.">
        <DataTable label="WhatsApp reminders" columns={cols} rows={q.data?.rows} rowKey={(r) => r.id} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}
          initialSort={{ key: 'w', dir: 'desc' }} emptyTitle="No reminders scheduled" emptyDescription="Reminders appear here when a follow-up has a WhatsApp reminder scheduled." />
      </Section>
    </div>
  );
}
