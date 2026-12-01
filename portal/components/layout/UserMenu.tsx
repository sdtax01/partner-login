import { Link } from 'react-router-dom';
import { LogOut, UserRound } from 'lucide-react';
import { Popover } from '../ui/Popover';
import { useAuth } from '@/auth/context';
import { initials } from '@/lib/format';

const ROLE_LABEL = { partner: 'Partner', staff: 'Staff', super_admin: 'Administrator' } as const;

export function UserMenu({ profilePath }: { profilePath?: string }) {
  const { profile, user, role, signOut } = useAuth();
  const name = profile?.full_name ?? user?.email ?? 'Account';
  return (
    <Popover label={`Account menu for ${name}`} trigger={<span aria-hidden className="grid h-9 w-9 place-items-center rounded-full bg-navy-900 text-sm font-semibold text-gold-300 ring-2 ring-gold-400/60">{initials(name)}</span>} panelClassName="w-64">
      {(close) => (
        <div>
          <div className="border-b border-line px-4 py-3">
            <p className="overflow-hidden text-ellipsis whitespace-nowrap text-sm font-semibold">{name}</p>
            <p className="overflow-hidden text-ellipsis whitespace-nowrap text-xs text-ink-muted">{user?.email}</p>
            {role && <p className="mt-1 text-xs font-semibold text-gold-700">{ROLE_LABEL[role]}</p>}
          </div>
          <div className="p-1.5">
            {profilePath && <Link to={profilePath} onClick={close} className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-navy-50"><UserRound className="h-4 w-4" aria-hidden /> My profile</Link>}
            <button type="button" onClick={() => void signOut()} className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-3 text-sm font-medium text-danger-700 hover:bg-danger-50"><LogOut className="h-4 w-4" aria-hidden /> Sign out</button>
          </div>
        </div>
      )}
    </Popover>
  );
}
