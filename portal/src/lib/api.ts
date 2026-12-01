import { supabase } from './supabase';
import { toAppError } from './errors';

interface Result { data: unknown; error: { message?: string; code?: string; details?: string } | null }

/** Awaits a PostgREST builder and returns typed data or throws an AppError with a friendly message. */
export async function unwrap<T>(p: PromiseLike<Result>): Promise<T> {
  let res: Result;
  try {
    res = await p;
  } catch (e) {
    throw toAppError(e);
  }
  if (res.error) throw toAppError(res.error);
  return res.data as T;
}

/** Typed RPC call. Money, ownership and approvals only ever change through these server functions. */
export function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  return unwrap<T>(supabase.rpc(name, args) as unknown as PromiseLike<Result>);
}

/** Typed table select helper: `await select<Client[]>(supabase.from('clients').select('*'))`. */
export const select = unwrap;

export { supabase };
