import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Tabs, TabPanel } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';
import { safeInternalLink, useMarkRead, useNotifications } from '@/features/notifications/api';
import { QueryView } from './parts';

export default function NotificationsPage() {
  const [tab, setTab] = useState('all');
  const q = useNotifications({ unreadOnly: tab === 'unread', limit: 100 });
  const mark = useMarkRead();
  const unread = (q.data ?? []).filter((n) => !n.read_at).length;

  return (
    <>
      <PageHeader title="Notifications" description="Updates about your clients, follow-ups, commissions and Shree Digitax announcements."
        actions={<Button variant="secondary" icon={<CheckCheck className="h-4 w-4" aria-hidden />} loading={mark.isPending} disabled={tab === 'all' && q.data ? unread === 0 : false} onClick={() => mark.mutate('all')}>Mark all as read</Button>} />
      <Tabs label="Notification filter" value={tab} onChange={setTab} tabs={[{ id: 'all', label: 'All' }, { id: 'unread', label: 'Unread' }]} />
      <TabPanel label={tab === 'unread' ? 'Unread notifications' : 'All notifications'}>
        {mark.isError && <p role="alert" className="mb-3 text-sm font-medium text-danger-700">Could not update notifications. Please try again.</p>}
        <QueryView query={q} label="notifications" skeletonRows={4} skeletonClass="h-20" isEmpty={(d) => d.length === 0}
          empty={<Card><EmptyState icon={<Bell className="h-6 w-6" aria-hidden />} title={tab === 'unread' ? 'You are all caught up' : 'No notifications yet'} description={tab === 'unread' ? 'You have no unread notifications.' : 'Updates will appear here as things happen on your account.'} /></Card>}>
          {(rows) => (
            <ul className="space-y-2" aria-label="Notifications">
              {rows.map((n) => {
                const link = safeInternalLink(n.link);
                return (
                  <li key={n.id} className={cn('card flex flex-wrap items-start justify-between gap-3 p-4', !n.read_at && 'border-gold-300 bg-gold-50')}>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">{n.title}{!n.read_at && <Badge tone="gold">Unread</Badge>}</p>
                      {n.body && <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink-soft">{n.body}</p>}
                      <p className="tabular mt-1 text-xs text-ink-muted">{formatDateTime(n.created_at)}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {link && <Link to={link} onClick={() => { if (!n.read_at) mark.mutate([n.id]); }} className="inline-flex min-h-[44px] items-center rounded-lg border border-navy-200 bg-white px-3 text-sm font-semibold text-navy-900 hover:bg-navy-50" aria-label={`Open: ${n.title}`}>Open</Link>}
                      {!n.read_at && <Button size="sm" variant="ghost" onClick={() => mark.mutate([n.id])} aria-label={`Mark as read: ${n.title}`}>Mark read</Button>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </QueryView>
      </TabPanel>
    </>
  );
}
