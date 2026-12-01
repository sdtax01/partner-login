import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Ban, Loader2, LogOut, ShieldQuestion } from 'lucide-react';
import { Brand } from '@/components/Brand';
import { Button } from '@/components/ui/Button';
import { COMPANY } from '@/lib/constants';
import { toAppError } from '@/lib/errors';
import { useAuth } from './context';

export function FullPageSpinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-ink-muted">
        <Loader2 className="h-7 w-7 animate-spin text-navy-800 motion-reduce:animate-none" aria-hidden />
        <span className="text-sm">{label}…</span>
      </div>
    </div>
  );
}

export function StatusScreen({ icon, title, children, actions, tone = 'gold' }: { icon: ReactNode; title: string; children: ReactNode; actions?: ReactNode; tone?: 'gold' | 'danger' }) {
  return (
    <main id="main" className="grid min-h-screen place-items-center bg-canvas px-4 py-10">
      <div className="card w-full max-w-md p-8 text-center">
        <div className="mb-6 flex justify-center"><Brand /></div>
        <div className={tone === 'danger' ? 'mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-danger-50 text-danger-600' : 'mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gold-50 text-gold-700 ring-1 ring-gold-200'}>{icon}</div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <div className="mt-2 space-y-2 text-sm text-ink-soft">{children}</div>
        {actions && <div className="mt-6 flex flex-col gap-2">{actions}</div>}
      </div>
    </main>
  );
}

function SignOutButton() {
  const { signOut } = useAuth();
  return <Button variant="secondary" icon={<LogOut className="h-4 w-4" aria-hidden />} onClick={() => void signOut()}>Sign out</Button>;
}

export function NoProfileScreen() {
  const { user } = useAuth();
  return (
    <StatusScreen icon={<ShieldQuestion className="h-7 w-7" aria-hidden />} title="Your account is not activated" actions={<SignOutButton />}>
      <p>You are signed in{user?.email ? <> as <strong>{user.email}</strong></> : null}, but this account has not been set up for the partner portal yet.</p>
      <p>Partner access is granted by Shree Digitax after your application is approved. If you believe this is a mistake, write to <a className="font-semibold text-navy-800 underline" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.</p>
    </StatusScreen>
  );
}

export function SuspendedScreen() {
  return (
    <StatusScreen icon={<Ban className="h-7 w-7" aria-hidden />} title="Your account is suspended" tone="danger" actions={<SignOutButton />}>
      <p>Access to the portal is paused for this account. Your data is safe, and nothing has been deleted.</p>
      <p>Please contact Shree Digitax on <a className="font-semibold text-navy-800 underline" href={`tel:+${COMPANY.phoneDigits}`}>{COMPANY.phoneDisplay}</a> or <a className="font-semibold text-navy-800 underline" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> to resolve this.</p>
    </StatusScreen>
  );
}

export function ProfileErrorScreen() {
  const { error, refreshProfile } = useAuth();
  return (
    <StatusScreen icon={<AlertTriangle className="h-7 w-7" aria-hidden />} title="We could not load your account" tone="danger"
      actions={<><Button onClick={() => void refreshProfile()}>Try again</Button><SignOutButton /></>}>
      <p role="alert">{toAppError(error).message}</p>
    </StatusScreen>
  );
}

export function ConfigErrorScreen({ problems }: { problems: string[] }) {
  return (
    <StatusScreen icon={<AlertTriangle className="h-7 w-7" aria-hidden />} title="Portal is not configured" tone="danger">
      <p>This deployment is missing its Supabase settings, so it cannot connect.</p>
      <ul className="list-disc pl-5 text-left">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
      <p>Set <code className="rounded bg-navy-50 px-1">VITE_SUPABASE_URL</code> and <code className="rounded bg-navy-50 px-1">VITE_SUPABASE_ANON_KEY</code> (see <code className="rounded bg-navy-50 px-1">.env.example</code>) and rebuild.</p>
    </StatusScreen>
  );
}

export function NotFoundScreen() {
  return (
    <StatusScreen icon={<AlertTriangle className="h-7 w-7" aria-hidden />} title="Page not found" actions={<Link to="/" className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800">Go to my dashboard</Link>}>
      <p>The page you are looking for does not exist or has moved.</p>
    </StatusScreen>
  );
}
