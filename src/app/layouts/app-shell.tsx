import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, ChevronDown, ChevronsLeft, ExternalLink, KeyRound, LogOut, Menu, Monitor, Moon, Sun, UserRound, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { AppFooter } from '@/components/site-footer';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { api } from '@/lib/api';
import { BrandMark } from '@/components/brand';
import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';
import { useSessionStore, type SessionEndReason } from '@/stores/session-store';
import { useThemeStore, type ThemePreference } from '@/stores/theme-store';
import { NAV_GROUPS, visibleNavItems } from '../navigation';
import { SessionTimer } from './session-timer';
import { CallbackAlerts, useCallbackCount } from '@/modules/callbacks/callback-alerts';
import { BuildStatusBar } from '@/modules/publishing/build-status';
import { NotificationBell } from '@/modules/notifications/notification-bell';

const NEXT_THEME: Record<ThemePreference, ThemePreference> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_ICON = { system: Monitor, light: Sun, dark: Moon } as const;
const COLLAPSED_KEY = 'ajaa-sidebar-collapsed';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase();
}

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

const iconBtn =
  'grid size-9 shrink-0 place-items-center rounded-full border bg-surface text-muted transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary';

/**
 * Signed-in layout: full-width header (brand · theme · session
 * timer · account menu), a collapsible sidebar under it (off-canvas on phones), the page, footer.
 */
export function AppShell() {
  const me = useSessionStore((s) => s.me);
  const signedOut = useSessionStore((s) => s.signedOut);
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { preference, setPreference } = useThemeStore();
  const ThemeIcon = THEME_ICON[preference];
  const items = visibleNavItems(me);
  const waiting = useCallbackCount(me);
  const roleNames = me?.roles.map((r) => r.name) ?? [];

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  function toggleCollapsed() {
    setCollapsed((c) => {
      try {
        if (c) localStorage.removeItem(COLLAPSED_KEY);
        else localStorage.setItem(COLLAPSED_KEY, '1');
      } catch {
        // Not remembered in private windows.
      }
      return !c;
    });
  }

  async function signOut(reason: SessionEndReason = 'logout') {
    setSigningOut(true);
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // Forget the session locally anyway; it expires on its own.
    }
    queryClient.clear();
    signedOut(reason);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-surface px-4 py-2 font-semibold text-primary focus:not-sr-only focus:fixed focus:top-2 focus:left-4"
      >
        Skip to main content
      </a>
      {me && <CallbackAlerts />}
      <ConfirmDialog
        open={confirmSignOut}
        title="Sign out?"
        confirmLabel="Sign out"
        danger
        pending={signingOut}
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={() => void signOut('logout')}
      >
        You will need a new sign-in code to come back. Other devices stay signed in; sign them out from My sessions.
      </ConfirmDialog>

      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-surface pr-4 md:pr-6">
        <div
          className={cn(
            'flex h-full shrink-0 items-center gap-3 pl-4 transition-[width] lg:border-r lg:pl-5',
            collapsed ? 'lg:w-18' : 'lg:w-64',
          )}
        >
          <button
            type="button"
            className={cn(iconBtn, 'lg:hidden')}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="app-sidebar"
            onClick={() => setMobileOpen((o) => !o)}
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
          <Link to="/" className="flex min-w-0 items-center gap-2.5" aria-label={`${BRAND.name} ${BRAND.product}, go to start page`}>
            <BrandMark className="size-10" />
            <span className={cn('hidden leading-tight sm:block', collapsed && 'lg:hidden')}>
              <span className="block text-sm font-bold tracking-tight text-primary">{BRAND.name}</span>
              <span className="block text-xs text-muted">{BRAND.product}</span>
            </span>
          </Link>
        </div>
        <span className="hidden min-w-0 flex-1 truncate pl-2 text-sm font-bold tracking-wider text-primary uppercase lg:block">
          {BRAND.name} {BRAND.product}
        </span>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <SessionTimer
            onTimeout={() => void signOut('idle')}
            onSignOut={() => void signOut('logout')}
            onEndedElsewhere={() => {
              queryClient.clear();
              signedOut('idle');
            }}
          />
          {me && <NotificationBell />}
          <a href={BRAND.website} target="_blank" rel="noopener noreferrer" className={iconBtn} aria-label="Open the website in a new tab" title="View website">
            <ExternalLink className="size-4" />
          </a>
          <button
            type="button"
            className={iconBtn}
            aria-label={`Theme: ${preference}. Switch to ${NEXT_THEME[preference]}`}
            title={`Theme: ${preference}`}
            onClick={() => setPreference(NEXT_THEME[preference])}
          >
            <ThemeIcon className="size-4" />
          </button>

          {me && (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                className="flex items-center gap-2.5 border-l py-1 pl-3 sm:pl-4"
                aria-haspopup="true"
                aria-expanded={menuOpen}
                aria-controls="account-menu"
                aria-label={`Account menu for ${me.user.fullName}`}
                onClick={() => setMenuOpen((o) => !o)}
              >
                <span className="hidden flex-col items-end text-right leading-tight sm:flex">
                  <strong className="text-sm font-semibold">{me.user.fullName}</strong>
                  <span className="max-w-48 truncate text-xs text-muted">{roleNames.join(', ') || 'No roles assigned'}</span>
                </span>
                <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                  {initials(me.user.fullName)}
                </span>
                <ChevronDown aria-hidden className={cn('size-4 text-muted transition-transform', menuOpen && 'rotate-180')} />
              </button>

              {menuOpen && (
                <div
                  id="account-menu"
                  role="group"
                  aria-label="Account"
                  className="absolute top-[calc(100%+0.625rem)] right-0 z-40 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl border bg-surface p-2 shadow-xl"
                >
                  <div className="mb-1.5 flex flex-col gap-1 border-b px-3 pt-2 pb-3">
                    <strong className="text-sm text-primary">{me.user.fullName}</strong>
                    <span className="text-xs break-all text-muted">{me.user.email}</span>
                    {roleNames.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {roleNames.map((r) => (
                          <span key={r} className="rounded-full border px-2 py-0.5 text-[11px] font-semibold text-primary">
                            {r}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <Link
                    to="/account/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-10 items-center gap-3 rounded-md px-2 text-sm hover:bg-surface-muted"
                  >
                    <span className="grid size-8 place-items-center rounded-md bg-primary/10 text-primary">
                      <UserRound className="size-4" aria-hidden />
                    </span>
                    My profile
                  </Link>
                  <Link
                    to="/account/sessions"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-10 items-center gap-3 rounded-md px-2 text-sm hover:bg-surface-muted"
                  >
                    <span className="grid size-8 place-items-center rounded-md bg-primary/10 text-primary">
                      <KeyRound className="size-4" aria-hidden />
                    </span>
                    My sessions & security
                  </Link>
                  <Link
                    to="/manual"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-10 items-center gap-3 rounded-md px-2 text-sm hover:bg-surface-muted"
                  >
                    <span className="grid size-8 place-items-center rounded-md bg-primary/10 text-primary">
                      <BookOpen className="size-4" aria-hidden />
                    </span>
                    User manual
                  </Link>
                  <button
                    type="button"
                    className="mt-1 flex min-h-10 w-full items-center gap-3 rounded-md border-t px-2 text-sm text-danger hover:bg-danger/10 disabled:opacity-60"
                    disabled={signingOut}
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmSignOut(true);
                    }}
                  >
                    <span className="grid size-8 place-items-center rounded-md bg-danger/10">
                      <LogOut className="size-4" aria-hidden />
                    </span>
                    {signingOut ? 'Signing out…' : 'Sign out'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <div className="flex flex-1">
        {mobileOpen && <div aria-hidden className="fixed inset-0 top-16 z-20 bg-black/40 lg:hidden" onClick={() => setMobileOpen(false)} />}

        <aside
          id="app-sidebar"
          aria-label="Primary"
          className={cn(
            'fixed top-16 bottom-0 left-0 z-20 flex w-64 flex-col border-r bg-surface transition-[transform,width] duration-200',
            mobileOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full',
            'lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:translate-x-0 lg:shadow-none',
            collapsed ? 'lg:w-18' : 'lg:w-64',
          )}
        >
          <nav aria-label="Main navigation" className="flex-1 overflow-x-hidden overflow-y-auto p-3">
            <div className="flex flex-col gap-4">
              {NAV_GROUPS.map((group) => {
                const groupItems = items.filter((i) => i.group === group);
                if (groupItems.length === 0) return null;
                const headingId = `nav-${group.toLowerCase()}`;
                return (
                  <section key={group} aria-labelledby={headingId}>
                    <h2 id={headingId} className={cn('mb-1.5 px-3 text-[11px] font-bold tracking-wider text-muted uppercase', collapsed && 'lg:sr-only')}>
                      {group}
                    </h2>
                    {collapsed && <div aria-hidden className="mx-2 mb-2 hidden border-t lg:block" />}
                    <ul className="flex flex-col gap-0.5">
                      {groupItems.map(({ to, label, icon: Icon }) => (
                        <li key={to}>
                          <NavLink
                            to={to}
                            // Exact match when another entry lives under this path (/content/project).
                            end={items.some((o) => o.to.startsWith(`${to}/`))}
                            title={collapsed ? label : undefined}
                            onClick={() => setMobileOpen(false)}
                            className={({ isActive }) =>
                              cn(
                                'group/nav relative flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                                collapsed && 'lg:justify-center lg:px-0',
                                isActive ? 'bg-primary font-semibold text-primary-foreground shadow-sm' : 'text-foreground/85 hover:bg-surface-muted hover:text-foreground',
                              )
                            }
                          >
                            {({ isActive }) => (
                              <>
                                <Icon className={cn('size-4.5 shrink-0 transition-colors', !isActive && 'text-muted group-hover/nav:text-primary')} aria-hidden />
                                <span className={cn('truncate', collapsed && 'lg:sr-only')}>{label}</span>
                                {to === '/callbacks' && waiting > 0 && (
                                  <span aria-label={`${waiting} waiting`} className={cn('ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-bold text-white dark:text-[#080909] tabular-nums', collapsed && 'lg:absolute lg:top-0.5 lg:right-1')}>
                                    {waiting}
                                  </span>
                                )}
                              </>
                            )}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </nav>
          <button
            type="button"
            className="m-3 hidden min-h-10 items-center justify-center gap-3 rounded-md border text-sm font-medium text-muted hover:bg-surface-muted hover:text-primary lg:flex"
            aria-expanded={!collapsed}
            aria-controls="app-sidebar"
            onClick={toggleCollapsed}
          >
            <ChevronsLeft aria-hidden className={cn('size-4 transition-transform', collapsed && 'rotate-180')} />
            <span className={cn(collapsed && 'sr-only')}>{collapsed ? 'Expand menu' : 'Collapse menu'}</span>
          </button>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <main id="main" tabIndex={-1} className="flex-1 px-4 py-6 focus:outline-none md:px-8 md:py-8">
            <div className="mx-auto w-full max-w-[110rem]">
              <BuildStatusBar />
              <Outlet />
            </div>
          </main>
          <AppFooter />
        </div>
      </div>
    </div>
  );
}
