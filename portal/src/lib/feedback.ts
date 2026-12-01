import type { ClientFeedback } from './types';

export interface FeedbackStats { count: number; average: number | null; positive: number; suggestion: number; complaint: number; awaitingResponse: number }

/** Summary of the rows the API returned. average is null (not 0) when there is nothing to average. */
export function feedbackStats(list: ClientFeedback[]): FeedbackStats {
  const count = list.length;
  const sum = list.reduce((a, f) => a + f.rating, 0);
  return {
    count,
    average: count ? Math.round((sum / count) * 10) / 10 : null,
    positive: list.filter((f) => f.category === 'positive').length,
    suggestion: list.filter((f) => f.category === 'suggestion').length,
    complaint: list.filter((f) => f.category === 'complaint').length,
    awaitingResponse: list.filter((f) => f.status === 'pending_response').length,
  };
}

export const FEEDBACK_STATUS_LABEL: Record<ClientFeedback['status'], string> = { new: 'New', pending_response: 'Awaiting Shree Digitax response', resolved: 'Resolved' };
