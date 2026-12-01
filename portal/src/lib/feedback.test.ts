import { describe, expect, it } from 'vitest';
import { feedbackStats } from './feedback';
import type { ClientFeedback } from './types';

const f = (rating: number, category: ClientFeedback['category'], status: ClientFeedback['status'] = 'new') => ({ rating, category, status }) as ClientFeedback;

describe('feedbackStats', () => {
  it('returns a null average (not 0) when there is no feedback', () => {
    expect(feedbackStats([])).toEqual({ count: 0, average: null, positive: 0, suggestion: 0, complaint: 0, awaitingResponse: 0 });
  });
  it('averages to one decimal and counts categories and awaiting responses', () => {
    const s = feedbackStats([f(5, 'positive'), f(4, 'positive'), f(2, 'complaint', 'pending_response'), f(3, 'suggestion')]);
    expect(s).toEqual({ count: 4, average: 3.5, positive: 2, suggestion: 1, complaint: 1, awaitingResponse: 1 });
  });
});
