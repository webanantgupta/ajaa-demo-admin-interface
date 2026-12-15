import type { BuildStatus, Deploy } from '@/lib/types';

export const STEPS = ['Waiting', 'Starting', 'Building', 'Live'] as const;

export interface BuildView {
  deploy: Deploy;
  tone: 'busy' | 'done' | 'failed' | 'manual';
  /** Index into STEPS of the step under way (STEPS.length when all are done). */
  step: number;
  percent: number;
  headline: string;
  detail: string;
  /** Rough time left, in words; null when there is nothing to wait for. */
  eta: string | null;
}

const seconds = (from: string | null, now: number) => (from ? Math.max(0, (now - new Date(from).getTime()) / 1000) : 0);

function words(s: number): string {
  if (s <= 5) return 'a few seconds left';
  if (s < 60) return `about ${Math.ceil(s / 10) * 10} seconds left`;
  const m = Math.ceil(s / 60);
  return `about ${m} minute${m === 1 ? '' : 's'} left`;
}

/** The build editors are waiting for: the one running, else the next in line. */
export function currentDeploy(s: BuildStatus): Deploy | undefined {
  return s.active.find((d) => d.status === 'building') ?? s.active.find((d) => d.status === 'triggered') ?? s.active[0];
}

/**
 * What to show for a build at `now` (server time). The percentage follows the step the website's
 * deploy script reports, nudged forward by the usual build time so the bar keeps moving; it only
 * reaches 100 when the server says the site is live.
 */
export function buildView(d: Deploy, s: BuildStatus, now: number): BuildView {
  const base = { deploy: d };
  switch (d.status) {
    case 'queued': {
      const waited = seconds(d.requestedAt, now);
      const left = Math.max(0, s.waitSeconds - waited);
      const late = waited > s.waitSeconds + 120;
      return {
        ...base,
        tone: 'busy',
        step: 0,
        percent: Math.min(10, s.waitSeconds ? (waited / s.waitSeconds) * 10 : 10),
        headline: 'Website update waiting to start',
        detail: late
          ? 'This should have started by now. Ask the administrator to check the API background worker.'
          : left > 0
            ? `Starts in ${Math.ceil(left)} s, so changes made together go live together.`
            : 'Starting now…',
        eta: late ? null : words(left + s.averageSeconds),
      };
    }
    case 'triggered':
    case 'building': {
      const running = seconds(d.triggeredAt, now);
      const byTime = Math.min(0.95, running / s.averageSeconds) * 100;
      const reported = d.progress ?? 0;
      const inner = Math.max(reported, Math.min(byTime, reported + 20));
      const building = d.status === 'building';
      const left = s.averageSeconds - running;
      return {
        ...base,
        tone: 'busy',
        step: building ? 2 : 1,
        percent: building ? Math.min(98, 15 + inner * 0.85) : Math.min(15, 10 + running / 10),
        headline: building ? 'Updating the website' : 'Website server is starting the update',
        detail: building && d.detail ? `${d.detail}…` : 'The live website stays up and unchanged until the new one is ready.',
        eta: left > 0 ? words(left) : 'taking a little longer than usual',
      };
    }
    case 'succeeded':
      return { ...base, tone: 'done', step: STEPS.length, percent: 100, headline: 'Your changes are live on the website', detail: d.detail && d.detail !== 'Live' ? d.detail : 'Already had the page open? Refresh it to see them.', eta: null };
    case 'failed':
      return { ...base, tone: 'failed', step: d.startedAt ? 2 : 1, percent: 100, headline: 'The website update failed', detail: `${d.detail ?? 'Unknown reason.'} Your changes are saved and will go live with the next successful update.`, eta: null };
    case 'skipped':
      return { ...base, tone: 'manual', step: 1, percent: 100, headline: 'Saved, but the website was not updated', detail: 'Automatic website updates are not set up on the API (WEBSITE_DEPLOY_HOOK_URL). Deploy the website by hand to show these changes.', eta: null };
  }
}

export type LiveState = 'live' | 'updating' | 'failed' | 'manual' | 'pending';

/** Whether what was published at `publishedAt` is on the website yet; null when not known. */
export function liveState(publishedAt: string | null, s: BuildStatus | undefined): LiveState | null {
  if (!publishedAt || !s) return null;
  if (s.liveSince && new Date(publishedAt) <= new Date(s.liveSince)) return 'live';
  if (s.active.length) return 'updating';
  if (s.last?.status === 'failed') return 'failed';
  if (s.last?.status === 'skipped') return 'manual';
  // No build has ever reported: nothing to compare with.
  return s.liveSince ? 'pending' : null;
}
