export interface EnvConfig { url: string; anonKey: string }

/** Validates the public Supabase settings. Returns the problems instead of throwing so the UI can render a friendly screen. */
export function readEnv(raw: Record<string, string | undefined> = import.meta.env as Record<string, string | undefined>): {
  config: EnvConfig | null;
  problems: string[];
} {
  const url = (raw.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = (raw.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const problems: string[] = [];
  if (!url) problems.push('VITE_SUPABASE_URL is not set.');
  else if (!/^https?:\/\/.+/i.test(url) || /YOUR-PROJECT/i.test(url)) problems.push('VITE_SUPABASE_URL is not a valid project URL.');
  if (!anonKey) problems.push('VITE_SUPABASE_ANON_KEY is not set.');
  else if (/YOUR-ANON/i.test(anonKey)) problems.push('VITE_SUPABASE_ANON_KEY is still the placeholder value.');
  return { config: problems.length ? null : { url, anonKey }, problems };
}

/**
 * Base URL of the Supabase Edge Functions (no trailing slash). VITE_FUNCTIONS_URL wins; when it is unset or still the placeholder the standard
 * hosted layout `<project url>/functions/v1` is derived. Returns null when neither can be determined.
 * Optional on purpose: only the admin portal calls Edge Functions, so a missing value must not block the partner portal.
 */
export function resolveFunctionsUrl(raw: Record<string, string | undefined> = import.meta.env as Record<string, string | undefined>): string | null {
  const explicit = (raw.VITE_FUNCTIONS_URL ?? '').trim().replace(/\/+$/, '');
  if (/^https?:\/\/.+/i.test(explicit) && !/YOUR-PROJECT/i.test(explicit)) return explicit;
  const base = (raw.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\/.+/i.test(base) && !/YOUR-PROJECT/i.test(base) ? `${base}/functions/v1` : null;
}
