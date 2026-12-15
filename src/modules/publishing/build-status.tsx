import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, CheckCircle2, ExternalLink, Loader2, RefreshCw, X, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { api, errorMessage } from '@/lib/api';
import type { BuildStatus } from '@/lib/types';
import { cn } from '@/lib/utils';
import { WEBSITE } from '@/modules/content/use-types';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';
import { buildView, currentDeploy, STEPS, type BuildView } from './build-progress';

export const BUILD_STATUS_KEY = ['publishing', 'status'] as const;

/** Where the website stands; every few seconds while a build is under way, else twice a minute. */
export function useBuildStatus() {
  const me = useSessionStore((s) => s.me);
  return useQuery({
    queryKey: BUILD_STATUS_KEY,
    queryFn: async () => {
      const status = await api<BuildStatus>('/publishing/status', { background: true });
      return { ...status, clockOffset: new Date(status.now).getTime() - Date.now() };
    },
    enabled: hasPermission(me, 'content.read'),
    staleTime: 0,
    refetchInterval: (q) => (q.state.data?.active.length ? 3_000 : 30_000),
  });
}

/** Re-renders every second while `on`, so countdowns and the bar move between polls. */
function useNow(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

const DISMISSED = 'ul-build-dismissed';
const readDismissed = () => {
  try {
    return sessionStorage.getItem(DISMISSED);
  } catch {
    return null;
  }
};

const BOX: Record<BuildView['tone'], string> = {
  busy: 'border-primary/30 bg-primary/5',
  done: 'border-success/30 bg-success/10',
  failed: 'border-danger/30 bg-danger/10',
  manual: 'border-warning/30 bg-warning/10',
};
const ICON = { busy: Loader2, done: CheckCircle2, failed: XCircle, manual: AlertTriangle } as const;
const ICON_TONE: Record<BuildView['tone'], string> = { busy: 'animate-spin text-primary', done: 'text-success', failed: 'text-danger', manual: 'text-warning' };

/**
 * The website update after a publish, on every screen: which step it is at, how long is left, and
 * when the change is really live. A finished update shows until dismissed or the page changes
 * build; a failed one stays until dismissed.
 */
export function BuildStatusBar() {
  const { data } = useBuildStatus();
  const qc = useQueryClient();
  const canPublish = hasPermission(useSessionStore((s) => s.me), 'content.publish');
  const deploy = data && currentDeploy(data);
  // Builds seen running in this tab: only those announce that they finished.
  const [watched, setWatched] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(readDismissed);
  if (deploy && watched !== deploy.id) setWatched(deploy.id);
  const now = useNow(Boolean(deploy));

  const retry = useMutation({
    mutationFn: () => api('/publishing/rebuild', { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: BUILD_STATUS_KEY }),
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (!data) return null;
  const last = data.last;
  const ended = !deploy && last && last.id !== dismissed && (watched === last.id || last.status === 'failed') ? last : null;
  const shown = deploy ?? ended;
  if (!shown) return null;
  const v = buildView(shown, data, now + data.clockOffset);
  const Icon = ICON[v.tone];
  const waiting = data.active.filter((d) => d.id !== shown.id).length;

  return (
    <section aria-label="Website update" className={cn('mb-5 rounded-xl border px-4 py-3', BOX[v.tone])}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <Icon className={cn('mt-0.5 size-5 shrink-0', ICON_TONE[v.tone])} aria-hidden />
        <div className="min-w-0 flex-1 basis-64">
          {/* Announced once per step, not on every tick of the countdown. */}
          <p className="text-sm font-semibold" role="status">
            {v.headline}
          </p>
          <p className="text-xs text-muted">
            {v.detail}
            {waiting > 0 && v.tone === 'busy' ? ' Newer changes are waiting and follow right after.' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {v.eta && <span className="text-xs whitespace-nowrap text-muted tabular-nums">{v.eta}</span>}
          {v.tone === 'done' && (
            <a href={WEBSITE} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-2 hover:underline">
              View website <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
          {v.tone === 'failed' && canPublish && (
            <Button size="sm" variant="outline" disabled={retry.isPending} onClick={() => retry.mutate()}>
              <RefreshCw className={cn('size-4', retry.isPending && 'animate-spin')} aria-hidden /> Try again
            </Button>
          )}
          <Link to="/publishing" className="text-xs whitespace-nowrap text-muted underline-offset-2 hover:underline">
            Details
          </Link>
          {v.tone !== 'busy' && (
            <button
              type="button"
              aria-label="Dismiss"
              className="grid size-7 place-items-center rounded-md text-muted hover:bg-surface-muted"
              onClick={() => {
                setDismissed(shown.id);
                try {
                  sessionStorage.setItem(DISMISSED, shown.id);
                } catch {
                  // Private window: it may show again after a reload.
                }
              }}
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </div>
      {v.tone === 'busy' && <BuildSteps view={v} className="mt-3" />}
    </section>
  );
}

/** Progress bar with its steps. */
function BuildSteps({ view, className }: { view: BuildView; className?: string }) {
  const pct = Math.round(view.percent);
  return (
    <div className={className}>
      <div className="flex items-center gap-3">
        <div role="progressbar" aria-label="Website update progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 flex-1 overflow-hidden rounded-full bg-primary/15">
          <div className="h-full rounded-full bg-primary transition-[width] duration-1000 ease-linear motion-reduce:transition-none" style={{ width: `${pct}%` }} />
        </div>
        <span className="w-9 text-right text-xs font-semibold tabular-nums">{pct}%</span>
      </div>
      <ol className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === view.step ? 'step' : undefined} className={cn('flex items-center gap-1.5', i === view.step ? 'font-semibold text-primary' : 'text-muted')}>
            {i < view.step ? <Check className="size-3.5 text-success" aria-hidden /> : <span aria-hidden className={cn('size-2 rounded-full', i === view.step ? 'bg-primary' : 'bg-primary/25')} />}
            {label}
            {i < view.step && <span className="sr-only">(done)</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
