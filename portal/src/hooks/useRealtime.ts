import { useEffect, useRef } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface RealtimeSub { table: string; filter?: string; keys: QueryKey[] }

/**
 * Subscribes to Postgres changes (RLS still applies to subscribers) and invalidates the given query keys.
 * Bursts are coalesced. Tables must be in the supabase_realtime publication server-side; if they are not, nothing
 * arrives and the queries keep their polling / focus-refetch behaviour.
 */
export function useRealtimeInvalidate(name: string, subs: RealtimeSub[], enabled = true) {
  const qc = useQueryClient();
  const ref = useRef(subs);
  ref.current = subs;
  const sig = subs.map((s) => `${s.table}|${s.filter ?? ''}`).join(';');

  useEffect(() => {
    if (!enabled) return;
    const timers = new Map<number, ReturnType<typeof setTimeout>>();
    let channel = supabase.channel(name);
    ref.current.forEach((s, i) => {
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table: s.table, ...(s.filter ? { filter: s.filter } : {}) }, () => {
        clearTimeout(timers.get(i));
        timers.set(i, setTimeout(() => ref.current[i]?.keys.forEach((k) => void qc.invalidateQueries({ queryKey: k })), 250));
      });
    });
    channel.subscribe();
    return () => {
      timers.forEach((t) => clearTimeout(t));
      void supabase.removeChannel(channel);
    };
  }, [name, sig, enabled, qc]);
}
