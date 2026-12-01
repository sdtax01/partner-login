import { describe, expect, it } from 'vitest';
import { waDisplay, waEligibility } from './waStatus';
import type { WhatsAppStatus } from './types';

const now = new Date('2026-11-29T06:30:00Z');
const row = (status: WhatsAppStatus, extra: Record<string, unknown> = {}) =>
  ({ status, scheduled_for: '2026-11-29T10:00:00Z', opened_at: null, sent_at: null, delivered_at: null, failure_reason: null, ...extra }) as Parameters<typeof waDisplay>[0];

describe('waDisplay honesty', () => {
  it('never calls an opened reminder "sent"', () => {
    const d = waDisplay(row('opened', { opened_at: '2026-11-29T06:00:00Z' }), now);
    expect(d.label).toBe('WhatsApp opened');
    expect(d.label.toLowerCase()).not.toContain('sent');
    expect(d.note).toMatch(/does not confirm the message was sent/);
    expect(d.actionable).toBe(false);
  });
  it('shows sent/delivered only for those DB statuses and says the provider confirmed it', () => {
    expect(waDisplay(row('sent', { sent_at: '2026-11-29T06:00:00Z' }), now).note).toMatch(/provider/);
    expect(waDisplay(row('delivered', { delivered_at: '2026-11-29T06:00:00Z' }), now).label).toBe('Delivered');
  });
  it('mirrors every DB status label exactly and only scheduled/due are actionable', () => {
    const all: WhatsAppStatus[] = ['scheduled', 'due', 'opened', 'sent', 'delivered', 'failed', 'cancelled'];
    expect(all.filter((s) => waDisplay(row(s), now).actionable)).toEqual(['scheduled', 'due']);
    expect(waDisplay(row('failed', { failure_reason: 'Number not on WhatsApp' }), now).note).toContain('Number not on WhatsApp');
  });
  it('keeps the DB status "Scheduled" after the time passes (only a note changes)', () => {
    const d = waDisplay(row('scheduled', { scheduled_for: '2026-11-29T05:00:00Z' }), now);
    expect(d.label).toBe('Scheduled');
    expect(d.note).toMatch(/has arrived/);
  });
});

describe('waEligibility (consent gate)', () => {
  const c = { whatsapp: null, mobile: '9876543210' };
  it('blocks when no consent record exists', () => expect(waEligibility(c, undefined)).toMatchObject({ ok: false, block: 'no_consent' }));
  it('blocks when the latest consent is withdrawn', () => expect(waEligibility(c, { granted: false })).toMatchObject({ ok: false, block: 'withdrawn' }));
  it('blocks when the number is not a valid Indian mobile', () => expect(waEligibility({ whatsapp: '12345', mobile: '12345' }, { granted: true })).toMatchObject({ ok: false, block: 'no_number' }));
  it('allows with consent and builds a wa.me link using the WhatsApp number first', () => {
    const e = waEligibility({ whatsapp: '9123456789', mobile: '9876543210' }, { granted: true });
    expect(e.ok).toBe(true);
    expect(e.link!('Hi there')).toBe('https://wa.me/919123456789?text=Hi%20there');
  });
});
