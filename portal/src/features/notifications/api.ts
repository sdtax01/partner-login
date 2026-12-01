import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { select, supabase } from '@/lib/api';
import type { AppNotification } from '@/lib/types';
import { useAuth } from '@/auth/context';
import { useRealtimeInvalidate } from '@/hooks/useRealtime';

export const notifKeys = {
  all: ['notifications'] as const,
  list: (uid: string | undefined, unreadOnly: boolean) => ['notifications', 'list', uid, unreadOnly] as const,
  unread: (uid: string | undefined) => ['notifications', 'unread', uid] as const,
};

export function useNotificationsLive() {
  const { user } = useAuth();
  const uid = user?.id;
  useRealtimeInvalidate(`notifications-${uid}`, [{ table: 'notifications', filter: `recipient_id=eq.${uid}`, keys: [notifKeys.all] }], !!uid);
}

export function useNotifications(opts: { unreadOnly?: boolean; limit?: number } = {}) {
  const { user } = useAuth();
  const { unreadOnly = false, limit = 100 } = opts;
  return useQuery({
    queryKey: [...notifKeys.list(user?.id, unreadOnly), limit],
    enabled: !!user,
    refetchInterval: 60_000,
    queryFn: () => {
      let q = supabase.from('notifications').select('*').eq('recipient_id', user!.id).order('created_at', { ascending: false }).limit(limit);
      if (unreadOnly) q = q.is('read_at', null);
      return select<AppNotification[]>(q);
    },
  });
}

export function useUnreadCount() {
  const { user } = useAuth();
  return useQuery({
    queryKey: notifKeys.unread(user?.id),
    enabled: !!user,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('recipient_id', user!.id).is('read_at', null);
      if (error) throw error;
      return count ?? 0;
    },
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: (ids: string[] | 'all') => {
      let q = supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('recipient_id', user!.id).is('read_at', null);
      if (ids !== 'all') q = q.in('id', ids);
      return select<null>(q);
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: notifKeys.all }),
  });
}

/** Only same-app absolute paths are followed from notification links. */
export function safeInternalLink(link: string | null): string | null {
  return link && /^\/(?!\/)/.test(link) ? link : null;
}
