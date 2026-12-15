import { describe, expect, it } from 'vitest';
import type { BuildStatus, Deploy } from '@/lib/types';
import { buildView, liveState } from './build-progress';

const T = Date.parse('2026-12-14T10:00:00Z');
const at = (s: number) => new Date(T + s * 1000).toISOString();
const deploy = (d: Partial<Deploy>): Deploy => ({ id: '1', number: 1, status: 'queued', reason: '', changes: [], detail: null, progress: null, requestedAt: at(0), triggeredAt: null, startedAt: null, finishedAt: null, triggeredBy: null, ...d });
const status = (s: Partial<BuildStatus> = {}): BuildStatus => ({ now: at(0), hookConfigured: true, waitSeconds: 60, averageSeconds: 180, liveSince: null, active: [], last: null, ...s });

describe('build progress', () => {
  it('counts down the wait, then follows the reported step, and never shows 100% before live', () => {
    const q = buildView(deploy({}), status(), T + 30_000);
    expect(q).toMatchObject({ step: 0, eta: 'about 4 minutes left' });
    expect(q.detail).toContain('Starts in 30 s');
    const b = buildView(deploy({ status: 'building', triggeredAt: at(0), progress: 55, detail: 'Building pages' }), status(), T + 60_000);
    expect(b).toMatchObject({ step: 2, detail: 'Building pages…', eta: 'about 2 minutes left' });
    expect(b.percent).toBeGreaterThan(60);
    const late = buildView(deploy({ status: 'building', triggeredAt: at(0), progress: 90 }), status(), T + 3600_000);
    expect(late.percent).toBeLessThan(100);
    expect(late.eta).toBe('taking a little longer than usual');
    expect(buildView(deploy({ status: 'succeeded' }), status(), T)).toMatchObject({ percent: 100, tone: 'done' });
  });

  it('says whether a publish is on the website yet', () => {
    expect(liveState(at(0), status({ liveSince: at(10) }))).toBe('live');
    expect(liveState(at(20), status({ liveSince: at(10), active: [deploy({})] }))).toBe('updating');
    expect(liveState(at(20), status({ liveSince: at(10), last: deploy({ status: 'failed' }) }))).toBe('failed');
    expect(liveState(at(20), status({ last: deploy({ status: 'skipped' }) }))).toBe('manual');
  });
});
