import { describe, expect, it } from 'vitest';
import { readEnv, resolveFunctionsUrl } from './env';

describe('resolveFunctionsUrl', () => {
  it('prefers VITE_FUNCTIONS_URL and strips trailing slashes', () => {
    expect(resolveFunctionsUrl({ VITE_FUNCTIONS_URL: 'https://fn.example.com/functions/v1//', VITE_SUPABASE_URL: 'https://abc.supabase.co' })).toBe('https://fn.example.com/functions/v1');
  });
  it('derives the hosted layout from the project URL', () => {
    expect(resolveFunctionsUrl({ VITE_SUPABASE_URL: 'https://abc.supabase.co/' })).toBe('https://abc.supabase.co/functions/v1');
  });
  it('returns null for missing or placeholder values', () => {
    expect(resolveFunctionsUrl({})).toBeNull();
    expect(resolveFunctionsUrl({ VITE_FUNCTIONS_URL: 'https://YOUR-PROJECT-REF.supabase.co/functions/v1' })).toBeNull();
    expect(resolveFunctionsUrl({ VITE_FUNCTIONS_URL: 'https://YOUR-PROJECT-REF.supabase.co/functions/v1', VITE_SUPABASE_URL: 'https://abc.supabase.co' })).toBe('https://abc.supabase.co/functions/v1');
    expect(resolveFunctionsUrl({ VITE_FUNCTIONS_URL: 'not a url' })).toBeNull();
  });
  it('does not make the functions URL a required setting', () => {
    expect(readEnv({ VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_ANON_KEY: 'k' }).problems).toEqual([]);
  });
});
