import { describe, expect, it } from 'vitest';
import { CLIENT_STATUS_ORDER } from './constants';
import { ADMIN_ONLY_STATUSES, allowedTargets, applyMove, canPartnerMove, groupByStatus } from './kanban';
import type { Client } from './types';

const client = (id: string, status: Client['status']) => ({ id, status }) as Client;

describe('kanban move rules (mirror app.clients_guard)', () => {
  it('has 12 stages', () => expect(CLIENT_STATUS_ORDER).toHaveLength(12));
  it('allows free movement among partner stages, including lost and on hold', () => {
    expect(canPartnerMove('new_lead', 'negotiation')).toBe(true);
    expect(canPartnerMove('negotiation', 'lost')).toBe(true);
    expect(canPartnerMove('lost', 'discussion')).toBe(true);
    expect(canPartnerMove('discussion', 'on_hold')).toBe(true);
  });
  it('never allows moving into an admin-controlled stage', () => {
    for (const s of ADMIN_ONLY_STATUSES) expect(canPartnerMove('awaiting_confirmation', s)).toBe(false);
  });
  it('never allows moving out of an admin-controlled stage', () => {
    for (const s of ADMIN_ONLY_STATUSES) expect(canPartnerMove(s, 'lost')).toBe(false);
  });
  it('rejects a no-op move', () => expect(canPartnerMove('new_lead', 'new_lead')).toBe(false));
  it('lists allowed targets', () => {
    const t = allowedTargets('new_lead');
    expect(t).toHaveLength(7);
    expect(t).not.toContain('new_lead');
    expect(t).not.toContain('onboarded');
    expect(allowedTargets('onboarded')).toEqual([]);
  });
  it('groups by status and applies optimistic moves immutably', () => {
    const list = [client('a', 'new_lead'), client('b', 'onboarded')];
    expect(groupByStatus(list).new_lead).toHaveLength(1);
    const moved = applyMove(list, 'a', 'discussion');
    expect(moved.find((c) => c.id === 'a')!.status).toBe('discussion');
    expect(list[0]!.status).toBe('new_lead');
    expect(applyMove(list, 'b', 'lost')).toBe(list);
    expect(applyMove(list, 'a', 'onboarded')).toBe(list);
  });
});
