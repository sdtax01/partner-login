import type { Client, ClientStatus } from './types';
import { CLIENT_STATUS_ORDER } from './constants';

/**
 * Stages only Shree Digitax can set (mirrors app.clients_guard() in 0003_crm.sql). The database trigger is the real
 * enforcement; these rules only decide what the UI offers.
 */
export const ADMIN_ONLY_STATUSES: readonly ClientStatus[] = ['onboarding_approved', 'onboarded', 'service_in_progress', 'service_completed'];

export const isAdminOnlyStatus = (s: ClientStatus) => ADMIN_ONLY_STATUSES.includes(s);

export function canPartnerMove(from: ClientStatus, to: ClientStatus): boolean {
  if (from === to) return false;
  return !isAdminOnlyStatus(from) && !isAdminOnlyStatus(to);
}

export function allowedTargets(from: ClientStatus): ClientStatus[] {
  return CLIENT_STATUS_ORDER.filter((s) => canPartnerMove(from, s));
}

export function groupByStatus(clients: Client[]): Record<ClientStatus, Client[]> {
  const out = Object.fromEntries(CLIENT_STATUS_ORDER.map((s) => [s, [] as Client[]])) as Record<ClientStatus, Client[]>;
  for (const c of clients) out[c.status]?.push(c);
  return out;
}

/** Optimistic move: returns a new list with the client's status changed (or the same list when the move is not allowed). */
export function applyMove(clients: Client[], id: string, to: ClientStatus): Client[] {
  const c = clients.find((x) => x.id === id);
  if (!c || !canPartnerMove(c.status, to)) return clients;
  return clients.map((x) => (x.id === id ? { ...x, status: to } : x));
}
