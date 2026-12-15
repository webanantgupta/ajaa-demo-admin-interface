import { ArrowLeft, Home, LogIn, RefreshCw, ShieldAlert, ServerCrash, SearchX, WifiOff, type LucideIcon } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { reportCrash } from '@/lib/crash';
import { isRouteErrorResponse, Link, useNavigate, useRouteError } from 'react-router';
import { BrandMark } from '@/components/brand';
import { PublicFooter } from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';

type Kind = '403' | '404' | '500' | '503' | 'offline' | 'update';

const KINDS: Record<Kind, { code: string; icon: LucideIcon; title: string; text: string }> = {
  '403': { code: '403', icon: ShieldAlert, title: 'You don’t have access to this page', text: 'Your role does not include this screen. Ask an administrator if you need it for your work.' },
  '404': { code: '404', icon: SearchX, title: 'Page not found', text: 'The link may be old or mistyped, or the item was deleted.' },
  '500': { code: '500', icon: ServerCrash, title: 'Something went wrong', text: 'This screen hit an unexpected error. Reload to try again; if it keeps happening, tell your administrator.' },
  '503': { code: '503', icon: ServerCrash, title: 'The admin can’t reach the server', text: 'The server may be restarting or under maintenance. Try again in a minute.' },
  offline: { code: '', icon: WifiOff, title: 'You are offline', text: 'Check your internet connection, then reload.' },
  update: { code: '', icon: RefreshCw, title: 'A new version is available', text: 'The admin was updated while this tab was open. Reload to continue.' },
};

/**
 * One look for every error: inside the app shell (`inline`) or full screen with the brand
 * (route crashes, server down). Actions: back, start page, reload, sign in.
 */
export function ErrorPage({ kind, inline = false, detail, actions }: { kind: Kind; inline?: boolean; detail?: string; actions?: ReactNode }) {
  const navigate = useNavigate();
  const k = KINDS[kind];
  const Icon = k.icon;
  const body = (
    <div className={cn('mx-auto flex max-w-lg flex-col items-center gap-3 text-center', inline ? 'py-16' : 'py-10')}>
      <span className="grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary">
        <Icon className="size-8" aria-hidden />
      </span>
      {k.code && <p className="text-5xl font-black tracking-tight text-primary/25 tabular-nums">{k.code}</p>}
      <h1 className="text-xl font-bold">{k.title}</h1>
      <p className="text-sm text-muted">{k.text}</p>
      {detail && <p className="rounded-md bg-surface-muted px-3 py-1.5 font-mono text-xs text-muted">{detail}</p>}
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {actions ?? (
          <>
            {(kind === '403' || kind === '404') && (
              <Button variant="outline" onClick={() => void navigate(-1)}>
                <ArrowLeft className="size-4" aria-hidden /> Go back
              </Button>
            )}
            {(kind === '500' || kind === '503' || kind === 'offline' || kind === 'update') && (
              <Button onClick={() => window.location.reload()}>
                <RefreshCw className="size-4" aria-hidden /> Reload
              </Button>
            )}
            <Link to="/" className="inline-flex h-10 items-center gap-2 rounded-lg border bg-surface px-3.5 text-sm font-medium hover:bg-surface-muted">
              <Home className="size-4" aria-hidden /> Start page
            </Link>
          </>
        )}
      </div>
    </div>
  );
  if (inline) return <div role="alert">{body}</div>;
  return (
    <div role="alert" className="flex min-h-dvh flex-col bg-background px-4 py-4 sm:px-6">
      <header className="flex items-center gap-2.5">
        <BrandMark className="size-9" />
        <span className="leading-tight">
          <span className="block text-sm font-bold text-primary">{BRAND.name}</span>
          <span className="block text-xs text-muted">{BRAND.product}</span>
        </span>
      </header>
      <main className="flex flex-1 items-center justify-center">{body}</main>
      <PublicFooter />
    </div>
  );
}

/** Router error boundary: 404s, a chunk missing after a deploy, or a crash while rendering. */
export function RouteErrorPage() {
  const error = useRouteError();
  // Real crashes are reported (Crash reports + email to super admins); 404/403 are not crashes.
  useEffect(() => {
    if (!isRouteErrorResponse(error)) reportCrash(error, { context: { kind: 'render' } });
  }, [error]);
  if (isRouteErrorResponse(error)) return <ErrorPage kind={error.status === 404 ? '404' : error.status === 403 ? '403' : '500'} />;
  const message = error instanceof Error ? error.message : '';
  if (/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(message)) return <ErrorPage kind="update" />;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return <ErrorPage kind="offline" />;
  return <ErrorPage kind="500" />;
}

/** "Sign in again" action for the session-expired case. */
export function SignInAgain() {
  return (
    <Link to="/login" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground">
      <LogIn className="size-4" aria-hidden /> Sign in
    </Link>
  );
}
