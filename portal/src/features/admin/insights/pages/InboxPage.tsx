import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusPill } from '@/components/ui/Badge';
import { Tabs, TabPanel } from '@/components/ui/Tabs';
import { Modal } from '@/components/ui/Modal';
import { TextField, TextareaField } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { safeInternalLink, useMarkRead, useNotifications } from '@/features/notifications/api';
import { useAdminAccess } from '../../AdminContext';
import { useAnnouncements, useFeedbackInbox, useReplySupport, useRespondFeedback, useSendAnnouncement, useSupportRequests } from '../api';
import { filterSupport, type SupportFilter } from '../logic2';
import { validateAnnouncement, validateReply } from '../logic';
import { QBlock } from '../parts';
import type { FeedbackRow, SupportRequest } from '../types';

const SUPPORT_TONE = { open: 'danger', in_progress: 'gold', closed: 'success' } as const;
const SUPPORT_LABEL = { open: 'Open', in_progress: 'In progress', closed: 'Closed' } as const;

function Notifications() {
  const q = useNotifications({ limit: 100 });
  const mark = useMarkRead();
  return (
    <QBlock query={q} label="notifications" isEmpty={(d) => d.length === 0} empty={<p className="p-6 text-center text-sm text-ink-muted">You are all caught up.</p>}>
      {(rows) => (
        <>
          <div className="mb-2 flex justify-end"><Button size="sm" variant="secondary" onClick={() => mark.mutate('all')} loading={mark.isPending}>Mark all read</Button></div>
          <ul className="divide-y divide-line/70">
            {rows.map((n) => { const link = safeInternalLink(n.link); return (
              <li key={n.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                <div className="min-w-0"><p className={n.read_at ? 'font-medium' : 'font-bold'}>{n.title}</p>{n.body && <p className="text-sm text-ink-muted">{n.body}</p>}<p className="text-xs text-ink-muted">{formatDateTime(n.created_at)}</p></div>
                <div className="flex gap-2">{link && <Link className="inline-flex min-h-[44px] items-center rounded-lg border border-line px-3 text-sm font-semibold" to={link} onClick={() => { if (!n.read_at) mark.mutate([n.id]); }}>Open</Link>}
                  {!n.read_at && <Button size="sm" variant="ghost" onClick={() => mark.mutate([n.id])}>Mark read</Button>}</div>
              </li>); })}
          </ul>
        </>
      )}
    </QBlock>
  );
}

function Announcements({ canSend }: { canSend: boolean }) {
  const q = useAnnouncements(); const send = useSendAnnouncement(); const toast = useToast();
  const [t, setT] = useState(''); const [b, setB] = useState(''); const [shown, setShown] = useState(false); const [confirm, setConfirm] = useState(false);
  const e = validateAnnouncement(t, b);
  return (
    <div className="space-y-6">
      {canSend && (
        <form noValidate onSubmit={(ev) => { ev.preventDefault(); setShown(true); if (!e.title && !e.body) setConfirm(true); }} className="space-y-3 rounded-2xl border border-line p-4">
          <h3 className="font-semibold">Send an announcement to all active partners</h3>
          <TextField label="Title" value={t} onChange={(x) => setT(x.target.value)} error={shown ? e.title : undefined} />
          <TextareaField label="Message" value={b} onChange={(x) => setB(x.target.value)} error={shown ? e.body : undefined} />
          <Button type="submit">Review and send</Button>
        </form>
      )}
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Send this to every active partner?" description="Partners are notified immediately. This cannot be recalled." dismissible={!send.isPending}
        footer={<><Button variant="secondary" onClick={() => setConfirm(false)} disabled={send.isPending}>Back</Button>
          <Button loading={send.isPending} onClick={() => send.mutate({ title: t, body: b }, { onSuccess: () => { toast.success('Announcement sent.'); setT(''); setB(''); setShown(false); setConfirm(false); }, onError: (x) => toast.error(errorMessage(x)) })}>Send</Button></>}>
        <p className="font-semibold">{t}</p><p className="whitespace-pre-wrap text-sm">{b}</p>
      </Modal>
      <QBlock query={q} label="announcements" isEmpty={(d) => d.length === 0} empty={<p className="text-sm text-ink-muted">No announcements sent yet.</p>}>
        {(rows) => <ul className="divide-y divide-line/70">{rows.map((a) => <li key={a.id} className="py-3"><p className="font-semibold">{a.title}</p><p className="whitespace-pre-wrap text-sm">{a.body}</p><p className="text-xs text-ink-muted">{formatDateTime(a.created_at)}</p></li>)}</ul>}
      </QBlock>
    </div>
  );
}

function Support() {
  const q = useSupportRequests(true); const reply = useReplySupport(); const toast = useToast();
  const [f, setF] = useState<SupportFilter>('open'); const [t, setT] = useState<SupportRequest | null>(null); const [text, setText] = useState(''); const [shown, setShown] = useState(false);
  const rows = useMemo(() => filterSupport(q.data ?? [], f), [q.data, f]);
  const err = validateReply(text);
  const go = (status: 'in_progress' | 'closed') => { setShown(true); if (err || !t) return; reply.mutate({ id: t.id, reply: text, status }, { onSuccess: () => { toast.success('Reply saved.'); setT(null); }, onError: (x) => toast.error(errorMessage(x)) }); };
  return (
    <>
      <Tabs label="Support filter" value={f} onChange={(v) => setF(v as SupportFilter)} tabs={(['open', 'in_progress', 'closed', 'all'] as SupportFilter[]).map((x) => ({ id: x, label: x === 'all' ? 'All' : SUPPORT_LABEL[x] }))} />
      <QBlock query={q} label="support requests" isEmpty={() => rows.length === 0} empty={<p className="p-6 text-center text-sm text-ink-muted">No requests here.</p>}>
        {() => <ul className="divide-y divide-line/70">{rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
            <div className="min-w-0"><p className="font-semibold">{r.subject} <StatusPill label={SUPPORT_LABEL[r.status]} tone={SUPPORT_TONE[r.status]} /></p>
              <p className="text-sm text-ink-muted">{r.partner?.profile?.full_name ?? 'Partner'} · {r.partner?.partner_code} · {formatDateTime(r.created_at)}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{r.message}</p>{r.admin_reply && <p className="mt-1 whitespace-pre-wrap rounded-lg bg-canvas p-2 text-sm"><strong>Reply:</strong> {r.admin_reply}</p>}</div>
            <Button size="sm" variant="secondary" onClick={() => { setT(r); setText(r.admin_reply ?? ''); setShown(false); }}>Reply</Button>
          </li>))}</ul>}
      </QBlock>
      <Modal open={!!t} onClose={() => setT(null)} title={t ? `Reply: ${t.subject}` : ''} dismissible={!reply.isPending}
        footer={<><Button variant="secondary" onClick={() => go('in_progress')} loading={reply.isPending}>Save, keep open</Button><Button onClick={() => go('closed')} loading={reply.isPending}>Reply and close</Button></>}>
        <TextareaField label="Your reply" value={text} onChange={(x) => setText(x.target.value)} error={shown && err ? err : undefined} data-autofocus />
      </Modal>
    </>
  );
}

function Feedback() {
  const q = useFeedbackInbox(true); const respond = useRespondFeedback(); const toast = useToast();
  const [t, setT] = useState<FeedbackRow | null>(null); const [text, setText] = useState(''); const [shown, setShown] = useState(false);
  const err = validateReply(text);
  return (
    <>
      <QBlock query={q} label="client feedback" isEmpty={(d) => d.length === 0} empty={<p className="p-6 text-center text-sm text-ink-muted">No feedback recorded yet.</p>}>
        {(rows) => <ul className="divide-y divide-line/70">{rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
            <div className="min-w-0"><p className="font-semibold">{r.client?.contact_person ?? 'Client'} · {r.service?.name ?? 'General'} · {r.rating}/5 <StatusPill label={r.status === 'resolved' ? 'Resolved' : r.status === 'pending_response' ? 'Needs response' : 'New'} tone={r.status === 'resolved' ? 'success' : 'gold'} /></p>
              {r.comment && <p className="text-sm">{r.comment}</p>}{r.admin_response && <p className="mt-1 rounded-lg bg-canvas p-2 text-sm"><strong>Response:</strong> {r.admin_response}</p>}<p className="text-xs text-ink-muted">{formatDateTime(r.created_at)}</p></div>
            <Button size="sm" variant="secondary" onClick={() => { setT(r); setText(r.admin_response ?? ''); setShown(false); }}>Respond</Button>
          </li>))}</ul>}
      </QBlock>
      <Modal open={!!t} onClose={() => setT(null)} title="Respond to feedback" dismissible={!respond.isPending}
        footer={<Button loading={respond.isPending} onClick={() => { setShown(true); if (err || !t) return; respond.mutate({ id: t.id, response: text, resolve: true }, { onSuccess: () => { toast.success('Response saved.'); setT(null); }, onError: (x) => toast.error(errorMessage(x)) }); }}>Save and resolve</Button>}>
        <TextareaField label="Response" value={text} onChange={(x) => setText(x.target.value)} error={shown && err ? err : undefined} data-autofocus />
      </Modal>
    </>
  );
}

export default function InboxPage() {
  const { can, isSuperAdmin } = useAdminAccess();
  const tabs = [{ id: 'notifications', label: 'Notifications' }, { id: 'announcements', label: 'Announcements' },
    ...(can('support') ? [{ id: 'support', label: 'Partner support' }] : []), ...(can('crm') ? [{ id: 'feedback', label: 'Client feedback' }] : [])];
  const [tab, setTab] = useState('notifications');
  return (
    <>
      <PageHeader title="Inbox & Announcements" description="Your notifications, partner support requests, client feedback and announcements to the partner network." />
      <Tabs label="Inbox sections" tabs={tabs} value={tab} onChange={setTab} />
      <TabPanel label={tabs.find((x) => x.id === tab)?.label ?? ''}><Card><div className="p-4">
        {tab === 'notifications' && <Notifications />}
        {tab === 'announcements' && <Announcements canSend={isSuperAdmin} />}
        {tab === 'support' && <Support />}
        {tab === 'feedback' && <Feedback />}
      </div></Card></TabPanel>
    </>
  );
}
