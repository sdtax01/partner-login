import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { homeFor, resolveAccess } from './access';
import { AuthContext, type AuthValue } from './context';
import { HomeRedirect, RequireRole } from './guards';

const base: AuthValue = {
  session: null, user: null, profile: null, role: null, status: 'signed_out', loading: false, error: null,
  signOut: async () => {}, refreshProfile: async () => {},
};
const withAuth = (v: Partial<AuthValue>, path: string) => render(
  <AuthContext.Provider value={{ ...base, ...v }}>
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>login page</p>} />
        <Route path="/" element={<HomeRedirect />} />
        <Route element={<RequireRole allow={['partner']} />}><Route path="/partner" element={<p>partner area</p>} /></Route>
        <Route element={<RequireRole allow={['staff', 'super_admin']} />}><Route path="/admin" element={<p>admin area</p>} /></Route>
      </Routes>
    </MemoryRouter>
  </AuthContext.Provider>,
);
const user = { id: 'u1', email: 'p@example.com' } as AuthValue['user'];

describe('resolveAccess', () => {
  it('decides by status and role', () => {
    expect(resolveAccess({ status: 'loading', role: null })).toEqual({ kind: 'loading' });
    expect(resolveAccess({ status: 'signed_out', role: null }).kind).toBe('login');
    expect(resolveAccess({ status: 'no_profile', role: null }).kind).toBe('no_profile');
    expect(resolveAccess({ status: 'suspended', role: 'partner' }).kind).toBe('suspended');
    expect(resolveAccess({ status: 'profile_error', role: null }).kind).toBe('error');
    expect(resolveAccess({ status: 'ready', role: 'partner' }, ['partner']).kind).toBe('allow');
    expect(resolveAccess({ status: 'ready', role: 'partner' }, ['staff'])).toEqual({ kind: 'redirect', to: '/partner' });
    expect(resolveAccess({ status: 'ready', role: 'staff' }, ['partner'])).toEqual({ kind: 'redirect', to: '/admin' });
  });
  it('maps roles to homes', () => {
    expect(homeFor('partner')).toBe('/partner');
    expect(homeFor('super_admin')).toBe('/admin');
    expect(homeFor(null)).toBe('/login');
  });
});

describe('route guards', () => {
  it('sends signed-out visitors to login', () => {
    withAuth({}, '/partner');
    expect(screen.getByText('login page')).toBeInTheDocument();
  });
  it('shows "not activated" for a user without a profile and offers sign out', () => {
    withAuth({ status: 'no_profile', user, session: {} as AuthValue['session'] }, '/partner');
    expect(screen.getByRole('heading', { name: /account is not activated/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument();
    expect(screen.queryByText('partner area')).not.toBeInTheDocument();
  });
  it('shows a clear suspended screen and never the portal', () => {
    withAuth({ status: 'suspended', role: 'partner', user }, '/partner');
    expect(screen.getByRole('heading', { name: /account is suspended/i })).toBeInTheDocument();
    expect(screen.queryByText('partner area')).not.toBeInTheDocument();
  });
  it('redirects a partner away from /admin and staff away from /partner', () => {
    const { unmount } = withAuth({ status: 'ready', role: 'partner', user }, '/admin');
    expect(screen.getByText('partner area')).toBeInTheDocument();
    unmount();
    withAuth({ status: 'ready', role: 'super_admin', user }, '/partner');
    expect(screen.getByText('admin area')).toBeInTheDocument();
  });
  it('lets the right role in, and routes "/" by role', () => {
    const { unmount } = withAuth({ status: 'ready', role: 'partner', user }, '/partner');
    expect(screen.getByText('partner area')).toBeInTheDocument();
    unmount();
    withAuth({ status: 'ready', role: 'staff', user }, '/');
    expect(screen.getByText('admin area')).toBeInTheDocument();
  });
  it('shows a retryable error when the profile could not be loaded (not "no profile")', () => {
    withAuth({ status: 'profile_error', error: new TypeError('Failed to fetch'), user }, '/partner');
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/could not reach the server/i);
  });
});
