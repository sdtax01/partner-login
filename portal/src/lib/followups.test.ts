import { describe, expect, it } from 'vitest';
import { bucketFollowUps, isNotInFuture } from './followups';
import type { FollowUpTask } from './types';

const task = (id: string, due_at: string, status: FollowUpTask['status'] = 'pending', completed_at: string | null = null) =>
  ({ id, due_at, status, completed_at }) as FollowUpTask;

// 2026-11-29 12:00 IST == 06:30 UTC
const now = new Date('2026-11-29T06:30:00Z');

describe('bucketFollowUps', () => {
  it('splits pending tasks into overdue / today / upcoming using the IST calendar day', () => {
    const b = bucketFollowUps([
      task('past', '2026-11-29T05:00:00Z'),
      task('later-today', '2026-11-29T12:00:00Z'), // 17:30 IST same day
      task('tomorrow', '2026-11-29T19:00:00Z'), // 00:30 IST on the 30th
      task('next-week', '2026-12-05T06:00:00Z'),
    ], now);
    expect(b.overdue.map((t) => t.id)).toEqual(['past']);
    expect(b.today.map((t) => t.id)).toEqual(['later-today']);
    expect(b.upcoming.map((t) => t.id)).toEqual(['tomorrow', 'next-week']);
  });
  it('treats a task due earlier today as overdue, matching the dashboard SQL', () => {
    const b = bucketFollowUps([task('morning', '2026-11-29T03:00:00Z')], now);
    expect(b.overdue).toHaveLength(1);
    expect(b.today).toHaveLength(0);
  });
  it('puts done and cancelled tasks in closed, newest first, and never in open buckets', () => {
    const b = bucketFollowUps([
      task('a', '2026-11-01T00:00:00Z', 'done', '2026-11-02T00:00:00Z'),
      task('b', '2026-11-01T00:00:00Z', 'cancelled'),
      task('c', '2026-11-20T00:00:00Z', 'done', '2026-11-21T00:00:00Z'),
    ], now);
    expect(b.closed.map((t) => t.id)).toEqual(['c', 'a', 'b']);
    expect(b.overdue.length + b.today.length + b.upcoming.length).toBe(0);
  });
  it('sorts overdue oldest first and skips unparseable dates', () => {
    const b = bucketFollowUps([task('new', '2026-11-28T00:00:00Z'), task('old', '2026-11-01T00:00:00Z'), task('bad', 'nope')], now);
    expect(b.overdue.map((t) => t.id)).toEqual(['old', 'new']);
  });
});

describe('isNotInFuture', () => {
  it('flags past and empty values, accepts future IST wall-clock times', () => {
    expect(isNotInFuture('', now)).toBe(true);
    expect(isNotInFuture('2026-11-29T11:00', now)).toBe(true);
    expect(isNotInFuture('2026-11-29T12:30', now)).toBe(false);
    expect(isNotInFuture('2026-12-01T10:00', now)).toBe(false);
  });
});
