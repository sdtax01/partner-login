import { toAppError } from '@/lib/errors';
import { functionError } from './logic';

export interface InvokeDeps { base: string | null; token: string | null; anonKey: string; fetchImpl?: typeof fetch; timeoutMs?: number }

/** POSTs JSON to a Supabase Edge Function with the signed-in user's JWT. The server re-checks super-admin; this only reports the outcome. */
export async function invokeFunction<T>(name: string, body: unknown, d: InvokeDeps): Promise<T> {
  if (!d.base) throw functionError(500, 'not_configured');
  if (!d.token) throw functionError(401);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), d.timeoutMs ?? 30_000);
  let res: Response;
  try {
    res = await (d.fetchImpl ?? fetch)(`${d.base}/${name}`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${d.token}`, apikey: d.anonKey },
      body: JSON.stringify(body),
    });
  } catch (e) {
    throw toAppError(e);
  } finally {
    clearTimeout(timer);
  }
  let json: unknown = null;
  try { json = await res.json(); } catch { /* non-JSON body: fall through to status-based message */ }
  if (!res.ok) throw functionError(res.status, typeof (json as { error?: unknown } | null)?.error === 'string' ? (json as { error: string }).error : undefined);
  return json as T;
}
