/** Maps Postgres / PostgREST / Supabase Auth / network errors to friendly, safe messages. Raw SQL text is never shown. */
export type ErrorKind = 'permission' | 'network' | 'validation' | 'conflict' | 'notfound' | 'auth' | 'unknown';

export class AppError extends Error {
  readonly kind: ErrorKind;
  readonly code?: string;
  readonly retryable: boolean;
  constructor(message: string, kind: ErrorKind = 'unknown', code?: string) {
    super(message);
    this.name = 'AppError';
    this.kind = kind;
    this.code = code;
    this.retryable = kind === 'network' || kind === 'unknown';
  }
}

interface ErrorLike { message?: unknown; code?: unknown; status?: unknown; name?: unknown }

const PREFIX_MESSAGES: Record<string, string> = {
  INVALID_MOBILE: 'Enter a valid 10-digit Indian mobile number (starting with 6, 7, 8 or 9).',
  INVALID_EMAIL: 'Enter a valid email address.',
  INVALID_INPUT: 'Some of the details entered are not valid. Please check the form.',
};

const PATTERNS: Array<[RegExp, string, ErrorKind]> = [
  [/Onboarding and service stages/i, 'Onboarding is approved by Shree Digitax, so this stage cannot be changed from the partner portal.', 'permission'],
  [/Ownership can only be changed/i, 'Client ownership can only be changed by Shree Digitax.', 'permission'],
  [/Mobile number can only be changed/i, 'The mobile number can only be changed by Shree Digitax. Contact support to request a change.', 'permission'],
  [/already (done|cancelled)/i, 'This follow-up has already been closed. Refresh to see the latest status.', 'conflict'],
  [/cannot be disputed/i, 'This commission entry cannot be disputed in its current status.', 'conflict'],
  [/Template is not approved/i, 'That message template is not approved.', 'validation'],
  [/Message text is required/i, 'Please enter the message text.', 'validation'],
  [/Invalid login credentials/i, 'Incorrect email or password.', 'auth'],
  [/Email not confirmed/i, 'Your email address has not been confirmed yet. Use the invitation link we emailed you.', 'auth'],
  [/same as the old|should be different from the old/i, 'Choose a password you have not used before.', 'validation'],
  [/Password should be at least|weak password|Password is too weak/i, 'That password is too weak. Use at least 8 characters with a mix of letters and numbers.', 'validation'],
  [/rate limit|too many requests|over_request_rate_limit/i, 'Too many attempts. Please wait a minute and try again.', 'validation'],
  [/JWT expired|invalid JWT|refresh_token_not_found|session.*(missing|expired)|Auth session missing/i, 'Your session has expired. Please sign in again.', 'auth'],
  [/User not allowed|signups? not allowed|Signups not allowed/i, 'New accounts cannot be created here. Partners are invited by Shree Digitax after approval.', 'permission'],
];

const NETWORK_RE = /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|offline|ERR_INTERNET/i;

export function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const o = (e ?? {}) as ErrorLike;
  const msg = typeof o.message === 'string' ? o.message : typeof e === 'string' ? e : '';
  return o.name === 'AuthRetryableFetchError' || o.status === 0 || NETWORK_RE.test(msg);
}

export function toAppError(e: unknown): AppError {
  if (e instanceof AppError) return e;
  if (isNetworkError(e)) return new AppError('We could not reach the server. Check your internet connection and try again.', 'network');
  const o = (e ?? {}) as ErrorLike;
  const msg = typeof o.message === 'string' ? o.message : typeof e === 'string' ? e : '';
  const code = typeof o.code === 'string' ? o.code : undefined;

  const prefix = /^([A-Z_]{5,}):?/.exec(msg)?.[1];
  if (prefix && PREFIX_MESSAGES[prefix]) return new AppError(PREFIX_MESSAGES[prefix], 'validation', prefix);

  for (const [re, text, kind] of PATTERNS) if (re.test(msg)) return new AppError(text, kind, code);

  switch (code) {
    case '42501':
      return new AppError("You don't have permission to do that.", 'permission', code);
    case '23505':
      return new AppError('This record already exists.', 'conflict', code);
    case '23514': case '22P02': case '22007': case '22003': case '23502':
      return new AppError('One of the values entered is not allowed. Please check the form.', 'validation', code);
    case '23503':
      return new AppError('A linked record could not be found. Refresh and try again.', 'conflict', code);
    case 'PGRST116':
      return new AppError('We could not find that record.', 'notfound', code);
    case 'PGRST301': case 'PGRST303':
      return new AppError('Your session has expired. Please sign in again.', 'auth', code);
    case 'PGRST202': case '42883': case '42P01':
      return new AppError('This feature is not available right now. Please contact support.', 'unknown', code);
  }
  if (o.status === 401) return new AppError('Your session has expired. Please sign in again.', 'auth');
  if (o.status === 403) return new AppError("You don't have permission to do that.", 'permission');
  return new AppError('Something went wrong. Please try again, or contact support if it continues.', 'unknown', code);
}

export const errorMessage = (e: unknown): string => toAppError(e).message;
