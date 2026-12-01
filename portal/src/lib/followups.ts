import { istDateKey, istInputToIso } from './format';
import type { FollowUpTask } from './types';

export interface FollowUpBuckets {
  /** pending and due_at is in the past (same rule as partner_dashboard().followups_overdue) */
  overdue: FollowUpTask[];
  /** pending, due later today (IST) (same rule as partner_dashboard().followups_due_today) */
  today: FollowUpTask[];
  /** pending, due after today (IST) */
  upcoming: FollowUpTask[];
  /** done or cancelled, newest first */
  closed: FollowUpTask[];
}

const byDue = (a: FollowUpTask, b: FollowUpTask) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
const closedAt = (t: FollowUpTask) => new Date(t.completed_at ?? t.due_at).getTime();

/** Pure: splits tasks into the Follow-up Centre buckets. Mirrors the dashboard's SQL so counts never disagree. */
export function bucketFollowUps(tasks: FollowUpTask[], now: Date): FollowUpBuckets {
  const out: FollowUpBuckets = { overdue: [], today: [], upcoming: [], closed: [] };
  const todayKey = istDateKey(now);
  const nowMs = now.getTime();
  for (const t of tasks) {
    if (t.status !== 'pending') { out.closed.push(t); continue; }
    const due = new Date(t.due_at).getTime();
    if (Number.isNaN(due)) continue;
    if (due < nowMs) out.overdue.push(t);
    else if (istDateKey(new Date(due)) === todayKey) out.today.push(t);
    else out.upcoming.push(t);
  }
  out.overdue.sort(byDue);
  out.today.sort(byDue);
  out.upcoming.sort(byDue);
  out.closed.sort((a, b) => closedAt(b) - closedAt(a));
  return out;
}

/** True when an IST datetime-local value is not in the future (1 minute of slack for clock drift). */
export function isNotInFuture(local: string, now: Date): boolean {
  if (!local) return true;
  const t = new Date(istInputToIso(local)).getTime();
  return Number.isNaN(t) || t < now.getTime() - 60_000;
}
