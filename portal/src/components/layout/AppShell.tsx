import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Brand } from '../Brand';
import { Modal } from '../ui/Modal';
import { cn } from '@/lib/cn';
import { NotificationBell } from './NotificationBell';
import { UserMenu } from './UserMenu';
import type { NavGroup } from './nav';

const COLLAPSE_KEY = 'sdt.sidebar.collapsed';
function readCollapsed(): boolean { try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; } }
function writeCollapsed(v: boolean) { try { localStorage.setItem(COLLAPSE_KEY, v ? '1' : '0'); } catch { /* storage unavailable: per-viewer convenience only */ } }

function NavList({ groups, collapsed, onNavigate }: { groups: NavGroup[]; collapsed?: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Primary" className="space-y-5">
      {groups.map((g, i) => (
        <div key={g.label ?? i}>
          {g.label && !collapsed && <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-navy-300">{g.label}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => (
              <li key={it.to}>
                <NavLink to={it.to} end={it.end} onClick={onNavigate} title={collapsed ? it.label : undefined}
                  className={({ isActive }) => cn('group flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                    isActive ? 'bg-white/10 text-white shadow-[inset_3px_0_0_#C6A15B]' : 'text-navy-100 hover:bg-white/5 hover:text-white', collapsed && 'justify-center px-0')}>
                  <it.icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                  <span className={cn(collapsed && 'sr-only')}>{it.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * Shared portal frame (partner now, admin later): skip link, landmarks, collapsible sidebar, mobile drawer, top bar with
 * notification bell + user menu, focus moved to the page heading on navigation. Render page routes via <Outlet/>.
 */
export function AppShell({ nav, portalLabel, notificationsPath, profilePath, banner }: { nav: NavGroup[]; portalLabel: string; notificationsPath: string; profilePath?: string; banner?: ReactNode }) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawer, setDrawer] = useState(false);
  const loc = useLocation();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo?.(0, 0);
    const h = document.getElementById('page-title') ?? document.getElementById('main');
    h?.focus({ preventScroll: true });
  }, [loc.pathname]);

  return (
    <div className="min-h-screen bg-canvas">
      <a href="#main" className="sr-only z-[70] rounded-lg bg-white px-4 py-3 font-semibold text-navy-900 shadow-pop focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to main content</a>

      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden flex-col bg-navy-900 text-white transition-[width] duration-200 md:flex', collapsed ? 'w-[72px]' : 'w-64')}>
        <div className={cn('flex h-16 items-center border-b border-white/10', collapsed ? 'justify-center' : 'px-4')}><Brand light compact={collapsed} sub={portalLabel} /></div>
        <div className="flex-1 overflow-y-auto px-3 py-5"><NavList groups={nav} collapsed={collapsed} /></div>
        <div className="border-t border-white/10 p-3">
          <button type="button" onClick={() => { setCollapsed(!collapsed); writeCollapsed(!collapsed); }} aria-pressed={collapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn('flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-sm text-navy-100 hover:bg-white/5', collapsed && 'justify-center px-0')}>
            {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" aria-hidden /> : <PanelLeftClose className="h-[18px] w-[18px]" aria-hidden />}
            <span className={cn(collapsed && 'sr-only')}>Collapse</span>
          </button>
        </div>
      </aside>

      <div className={cn('transition-[padding] duration-200', collapsed ? 'md:pl-[72px]' : 'md:pl-64')}>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-line bg-white/90 px-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setDrawer(true)} aria-label="Open navigation menu" className="grid h-11 w-11 place-items-center rounded-lg text-navy-800 hover:bg-navy-50 md:hidden"><Menu className="h-5 w-5" aria-hidden /></button>
            <div className="md:hidden"><Brand sub={portalLabel} compact /></div>
            <p className="hidden text-sm font-semibold text-ink-soft md:block">{portalLabel}</p>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell allPath={notificationsPath} />
            <UserMenu profilePath={profilePath} />
          </div>
        </header>
        {banner}
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1280px] px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] outline-none sm:px-6 lg:px-8"><Outlet /></main>
        <footer className="px-6 pb-8 text-center text-xs text-ink-muted">© Shree Digitax Solutions · Taxation, accounting &amp; compliance</footer>
      </div>

      <Modal open={drawer} onClose={() => setDrawer(false)} title="Menu" variant="drawer" side="left">
        <div className="-mx-5 -my-4 min-h-full bg-navy-900 px-3 py-4"><NavList groups={nav} onNavigate={() => setDrawer(false)} /></div>
      </Modal>
    </div>
  );
}
