import { useState, type FormEvent } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusPill } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/EmptyState';
import { TextField } from '@/components/ui/FormField';
import { formatDate } from '@/lib/format';
import { profileSchema, validate, type FieldErrors } from '@/lib/validation';
import type { Profile } from '@/lib/types';
import { useAuth } from '@/auth/context';
import { useUpdateProfile } from './api';
import { usePartner } from './PartnerContext';

export default function ProfilePage() {
  const { profile, status, refreshProfile } = useAuth();
  const partner = usePartner();
  return (
    <>
      <PageHeader title="My Profile" description="Keep your contact details up to date. Your partner code, city and sign-in email are managed by Shree Digitax." />
      {!profile ? (
        status === 'loading'
          ? <div aria-busy="true" className="space-y-3"><span role="status" className="sr-only">Loading profile</span><Skeleton className="h-40" /></div>
          : <Card><ErrorState title="We could not load your profile" error={new Error('Profile unavailable')} onRetry={() => void refreshProfile()} /></Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Contact details" />
            <ProfileForm key={profile.updated_at} profile={profile} />
          </Card>
          <Card>
            <CardHeader title="Partner account" />
            <dl className="space-y-3 p-5 pt-3 text-sm">
              <Row k="Partner code" v={<span className="tabular font-semibold">{partner.partner_code}</span>} />
              <Row k="Sign-in email" v={profile.email ?? '—'} />
              <Row k="City" v={partner.city ?? '—'} />
              <Row k="Joined" v={formatDate(partner.joined_at)} />
              <Row k="Status" v={<StatusPill label={partner.status === 'active' ? 'Active' : 'Suspended'} tone={partner.status === 'active' ? 'success' : 'danger'} />} />
            </dl>
          </Card>
        </div>
      )}
    </>
  );
}

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex flex-wrap justify-between gap-2 border-b border-line/70 pb-2 last:border-0"><dt className="text-ink-muted">{k}</dt><dd className="min-w-0 break-words text-right">{v}</dd></div>
);

function ProfileForm({ profile }: { profile: Profile }) {
  const update = useUpdateProfile();
  const [v, setV] = useState({ full_name: profile.full_name, mobile: profile.mobile ?? '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const dirty = v.full_name.trim() !== profile.full_name || v.mobile.trim() !== (profile.mobile ?? '');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = validate(profileSchema, v);
    if (r.errors) { setErrors(r.errors); return; }
    setErrors({});
    update.mutate(r.data);
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4 p-5 pt-3">
      <TextField label="Full name" value={v.full_name} onChange={(e) => setV((s) => ({ ...s, full_name: e.target.value }))} error={errors.full_name} required autoComplete="name" maxLength={120} />
      <TextField label="Mobile number" type="tel" inputMode="numeric" value={v.mobile} onChange={(e) => setV((s) => ({ ...s, mobile: e.target.value }))} error={errors.mobile} required autoComplete="tel-national" hint="10-digit Indian mobile number." />
      <Button type="submit" loading={update.isPending} disabled={!dirty}>Save changes</Button>
    </form>
  );
}
