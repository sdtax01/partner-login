import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { Popover } from '../ui/Popover';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import { ErrorState } from '../ui/EmptyState';
import { useMarkRead, useNotifications, useNotificationsLive, useUnreadCount, safeInternalLink } from '@/features/notifications/api';
import { formatRelative } from '@/lib/format';
import { useToast } from '../ui/Toast';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/cn';

export function NotificationBell({ allPath }: { allPath: string }) {
  useNotificationsLive();
  const nav = useNavigate();
  const toast = useToast();
  const unread = useUnreadCount();
  const list = useNotifications({ limit: 8 });
  const mark = useMarkRead();
  const count = unread.data ?? 0;

  return (
    <Popover label={count ? `Notifications, ${count} unread` : 'Notifications'} trigger={
      <>
        <Bell className="h-5 w-5" aria-hidden />
        {count > 0 && <span aria-hidden className="absolute right-1 top-1 grid min-h-[18px] min-w-[18px] place-items-center rounded-full bg-gold-500 px-1 text-[10px] font-bold leading-none text-navy-950">{count > 99 ? '99+' : count}</span>}
      </>
    } panelClassName="w-[min(24rem,calc(100vw-1.5rem))] max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:w-auto">
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-serif text-base font-semibold">Notifications</h2>
            <Button size="sm" variant="ghost" disabled={!count} loading={mark.isPending} icon={<CheckCheck className="h-4 w-4" aria-hidden />}
              onClick={() => mark.mutate('all', { onError: (e) => toast.error(errorMessage(e)) })}>Mark all read</Button>
          </div>
          {list.isPending ? (
            <div className="space-y-3 p-4" aria-busy="true"><Skeleton className="h-10" /><Skeleton className="h-10" /><span role="status" className="sr-only">Loading notifications</span></div>
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} title="Could not load notifications" />
          ) : list.data.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-ink-muted">You are all caught up.</p>
          ) : (
            <ul className="max-h-[22rem] divide-y divide-line/70 overflow-auto">
              {list.data.map((n) => {
                const target = safeInternalLink(n.link);
                return (
                  <li key={n.id}>
                    <button type="button" className={cn('flex min-h-[56px] w-full gap-3 px-4 py-3 text-left hover:bg-gold-50/60', !n.read_at && 'bg-gold-50/40')}
                      onClick={() => { if (!n.read_at) mark.mutate([n.id]); close(); if (target) nav(target); }}>
                      <span aria-hidden className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read_at ? 'bg-transparent' : 'bg-gold-500')} />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-ink">{n.title}{!n.read_at && <span className="sr-only"> (unread)</span>}</span>
                        {n.body && <span className="line-clamp-2 block text-sm text-ink-soft">{n.body}</span>}
                        <span className="mt-0.5 block text-xs text-ink-muted">{formatRelative(n.created_at)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="border-t border-line p-2"><Link to={allPath} onClick={close} className="flex min-h-[44px] items-center justify-center rounded-lg text-sm font-semibold text-navy-800 hover:bg-navy-50">View all notifications</Link></div>
        </div>
      )}
    </Popover>
  );
}
