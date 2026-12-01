import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, LinkIcon } from 'lucide-react';
import { supabase } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { forgotSchema, loginSchema, newPasswordSchema, validate, type FieldErrors } from '@/lib/validation';
import { INITIAL_AUTH_LINK } from '@/lib/authLink';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './context';
import { FullPageSpinner } from './screens';

function FormError({ message }: { message: string | null }) {
  return message ? <p role="alert" className="rounded-lg border border-danger-600/30 bg-danger-50 px-3 py-2 text-sm text-danger-700">{message}</p> : null;
}

export function LoginPage() {
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const v = validate(loginSchema, { email, password });
    if (v.errors) { setErrors(v.errors); return; }
    setErrors({});
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: v.data.email, password: v.data.password });
    setBusy(false);
    if (error) { setFormError(errorMessage(error)); return; }
    nav(from && from.startsWith('/') ? from : '/', { replace: true });
  };

  return (
    <AuthLayout title="Sign in" subtitle="Welcome back to the Shree Digitax Partner Network."
      footer={<p>Access is by invitation only. Partners receive an email invitation from Shree Digitax after their application is approved.</p>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={formError} />
        <TextField label="Email" type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} required />
        <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} required />
        <Button type="submit" size="lg" className="w-full" loading={busy}>Sign in</Button>
        <p className="text-center text-sm"><Link to="/forgot-password" className="font-semibold text-navy-800 underline underline-offset-2">Forgot your password?</Link></p>
      </form>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const v = validate(forgotSchema, { email });
    if (v.errors) { setError(v.errors.email); return; }
    setError(undefined);
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(v.data.email, { redirectTo: `${window.location.origin}/set-password` });
    setBusy(false);
    // Only surface transport / rate-limit problems; never reveal whether an account exists.
    if (err && /fetch|network|rate|too many/i.test(err.message)) { setFormError(errorMessage(err)); return; }
    setSent(true);
  };

  return (
    <AuthLayout title="Reset your password" subtitle="Enter your email and we will send you a secure link." footer={<Link to="/login" className="font-semibold text-navy-800 underline">Back to sign in</Link>}>
      {sent ? (
        <div role="status" className="rounded-xl border border-success-600/30 bg-success-50 p-4 text-sm text-success-700">
          <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4" aria-hidden /> Check your inbox</p>
          <p className="mt-1">If an account exists for <strong>{email}</strong>, a password reset link is on its way. The link expires after a short time.</p>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <FormError message={formError} />
          <TextField label="Email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} required />
          <Button type="submit" size="lg" className="w-full" loading={busy}>Send reset link</Button>
        </form>
      )}
    </AuthLayout>
  );
}

/** Landing page for Supabase invite AND recovery links, and also usable by a signed-in user to change password. */
export function SetPasswordPage() {
  const { session, status, user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'loading') return <FullPageSpinner label="Verifying your link" />;

  if (!session) {
    return (
      <AuthLayout title="This link is not valid" subtitle="The invitation or reset link has expired or was already used."
        footer={<Link to="/login" className="font-semibold text-navy-800 underline">Back to sign in</Link>}>
        <div className="space-y-4 text-sm text-ink-soft">
          <p className="flex items-start gap-2"><LinkIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />For security, these links work once and expire quickly. Request a new link and use the newest email.</p>
          <Link to="/forgot-password" className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-navy-900 px-4 font-semibold text-white hover:bg-navy-800">Email me a new link</Link>
        </div>
      </AuthLayout>
    );
  }

  const invited = INITIAL_AUTH_LINK.type === 'invite';
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const v = validate(newPasswordSchema, { password, confirm });
    if (v.errors) { setErrors(v.errors); return; }
    setErrors({});
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: v.data.password });
    setBusy(false);
    if (error) { setFormError(errorMessage(error)); return; }
    toast.success('Password saved. You are signed in.');
    nav('/', { replace: true });
  };

  return (
    <AuthLayout title={invited ? 'Welcome! Set your password' : 'Choose a new password'} subtitle={`Signed in as ${user?.email ?? 'your account'}. Choose a password to secure your account.`}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={formError} />
        <TextField label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint="At least 8 characters, with letters and numbers." required />
        <TextField label="Confirm password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} required />
        <Button type="submit" size="lg" className="w-full" loading={busy}>Save password</Button>
      </form>
    </AuthLayout>
  );
}

/** Invite/recovery emails can land on any path (site root); forward them to /set-password. */
export function AuthLinkRedirect() {
  const loc = useLocation();
  if ((INITIAL_AUTH_LINK.type === 'invite' || INITIAL_AUTH_LINK.type === 'recovery' || (INITIAL_AUTH_LINK.error && loc.pathname === '/')) && loc.pathname !== '/set-password') {
    return <Navigate to="/set-password" replace />;
  }
  return null;
}
