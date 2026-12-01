import { describe, expect, it } from 'vitest';
import { AppError, errorMessage, toAppError } from './errors';

describe('toAppError', () => {
  it('maps sqlstate 42501 to a permission message', () => {
    const e = toAppError({ code: '42501', message: 'new row violates row-level security policy for table "clients"' });
    expect(e.kind).toBe('permission');
    expect(e.message).toBe("You don't have permission to do that.");
    expect(e.message).not.toMatch(/row-level|clients/);
  });
  it('maps RPC message prefixes', () => {
    expect(toAppError({ message: 'INVALID_MOBILE: enter a valid 10-digit Indian mobile number', code: 'P0001' }).message).toMatch(/10-digit Indian mobile/);
    expect(toAppError({ message: 'INVALID_EMAIL', code: 'P0001' }).kind).toBe('validation');
  });
  it('explains the onboarding guard trigger specifically', () => {
    const e = toAppError({ code: '42501', message: 'Onboarding and service stages are controlled by an administrator' });
    expect(e.message).toMatch(/approved by Shree Digitax/);
  });
  it('maps constraint violations and unknown errors without leaking SQL', () => {
    expect(toAppError({ code: '23505', message: 'duplicate key value violates unique constraint "uq_clients_mobile"' }).message).toBe('This record already exists.');
    const u = toAppError({ code: 'XX000', message: 'select * from secret_table failed at relation "x"' });
    expect(u.message).not.toMatch(/select|relation/);
    expect(u.retryable).toBe(true);
  });
  it('detects network failures', () => {
    const e = toAppError(new TypeError('Failed to fetch'));
    expect(e.kind).toBe('network');
    expect(e.retryable).toBe(true);
    expect(toAppError({ message: 'TypeError: Failed to fetch', code: '' }).kind).toBe('network');
  });
  it('maps auth errors', () => {
    expect(errorMessage({ message: 'Invalid login credentials' })).toBe('Incorrect email or password.');
    expect(toAppError({ message: 'JWT expired' }).kind).toBe('auth');
    expect(toAppError({ message: 'Signups not allowed for this instance' }).kind).toBe('permission');
  });
  it('passes AppError through', () => {
    const a = new AppError('x', 'conflict');
    expect(toAppError(a)).toBe(a);
  });
});
