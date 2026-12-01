import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readEnv } from './env';

const { config, problems } = readEnv();

/** Non-empty when the deployment is missing its Supabase settings; the app renders <ConfigErrorScreen/> instead of crashing. */
export const configProblems: string[] = problems;

/**
 * Browser client. Uses the public anon key only; every permission is enforced by Postgres RLS.
 * Default (implicit) auth flow is intentional: invite and recovery links created by Supabase Auth carry tokens in the
 * URL hash and have no PKCE verifier, so they only work with the implicit flow.
 */
export const supabase: SupabaseClient = config
  ? createClient(config.url, config.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : (null as unknown as SupabaseClient);
