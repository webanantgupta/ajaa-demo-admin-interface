import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { useStickyColumn } from '@/components/data/data-table';
import { PageSkeleton } from '@/components/data/skeleton';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { BarList, duration } from './widgets';

/* Shapes of the API's /analytics/* reports (backend/src/modules/analytics/reports). */
interface FunnelReport {
  label: string;
  funnel: string;
  conversionRate: number;
  steps: { label: string; sessions: number; ofStart: number; fromPrevious: number; dropOff: number }[];
  available: { key: string; label: string }[];
}
interface JourneyReport {
  entryPages: { path: string; sessions: number; share: number }[];
  nextPages: { from: string; to: string; count: number }[];
  topPaths: { steps: string[]; sessions: number }[];
}
interface ProductReport {
  sections: { section: string; label: string; views: number; sessions: number; avgTimeSeconds: number }[];
  pages: { path: string; views: number; sessions: number; avgTimeSeconds: number; avgScrollPct: number | null; conversions: number; conversionRate: number }[];
}
interface CampaignReport {
  totals: { sessions: number; leads: number; contactClicks: number; enquiriesSent: number };
  campaigns: { campaign: string; source: string | null; medium: string | null; sessions: number; bounceRate: number; avgSessionSeconds: number; contactClicks: number; enquiriesSent: number; leads: number; leadsWon: number; conversionRate: number }[];
}

export function Panel({ title, hint, children, className }: { title: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function useReport<T>(path: string, days: number, extra: Record<string, string> = {}) {
  return useQuery({
    queryKey: ['analytics', path, days, extra],
    queryFn: () => api<T>(`/analytics/${path}`, { query: { days, ...extra } }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}

function Loading<T>({ q, children }: { q: { isPending: boolean; isError: boolean; error: unknown; data?: T }; children: (d: T) => React.ReactNode }) {
  if (q.isPending) return <PageSkeleton cards={2} />;
  if (q.isError) return <p className="py-16 text-center text-sm text-danger">{errorMessage(q.error)}</p>;
  return <>{q.data !== undefined && children(q.data)}</>;
}

/** A plain report table with a frozen first column (house rule for sideways-scrolling tables). */
function ReportTable({ head, rows, minWidth = 640 }: { head: { label: string; right?: boolean }[]; rows: React.ReactNode[][]; minWidth?: number }) {
  const sticky = useStickyColumn();
  if (rows.length === 0) return <p className="text-sm text-muted">No visits in this period yet.</p>;
  return (
    <div className="relative overflow-x-auto" onScroll={sticky.onScroll}>
      <table className="w-full text-sm" style={{ minWidth }}>
        <thead className="text-left text-xs text-muted">
          <tr>
            {head.map((h, i) => (
              <th key={h.label} className={cn('px-2 py-1.5 font-medium whitespace-nowrap', h.right && 'text-right', i === 0 && cn('pl-0', sticky.head({ bg: 'bg-surface' }), 'left-0'))}>
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, i) => (
            <tr key={i} className="group">
              {r.map((c, j) => (
                <td key={j} className={cn('px-2 py-1.5 tabular-nums', head[j]?.right && 'text-right', j === 0 && cn('pl-0', sticky.body({ bg: 'bg-surface' }), 'left-0'))}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const mono = (s: string) => <span className="font-mono text-xs" title={s}>{s}</span>;

/* ---------------- Funnels ---------------- */

/** `funnel` lives in the page URL (?funnel=enquiry), so a view can be shared. */
export function FunnelView({ days, funnel, onFunnel }: { days: number; funnel: string; onFunnel: (key: string) => void }) {
  const q = useReport<FunnelReport>('funnel', days, { funnel });
  return (
    <Loading q={q}>
      {(f) => (
        <div className="flex flex-col gap-4">
          <FilterCapsules label="Funnel" active={f.funnel} onSelect={onFunnel} items={f.available.map((a) => ({ key: a.key, label: a.label, count: undefined }))} />
          <Panel title={f.label} hint={`${f.conversionRate}% of visits got to the last step. Steps count within one visit, in order.`}>
            <ol className="flex flex-col gap-3">
              {f.steps.map((s, i) => (
                <li key={s.label}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium">
                      <span className="mr-2 text-muted tabular-nums">{i + 1}.</span>
                      {s.label}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      <strong>{s.sessions.toLocaleString()}</strong> <span className="text-muted">· {s.ofStart}%</span>
                    </span>
                  </div>
                  <div className="mt-1 h-3 overflow-hidden rounded-full bg-surface-muted" aria-hidden>
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(s.ofStart, s.sessions ? 1 : 0)}%` }} />
                  </div>
                  {i > 0 && (
                    <p className={cn('mt-1 text-xs', s.fromPrevious < 30 ? 'text-danger' : 'text-muted')}>
                      {s.fromPrevious}% of the previous step · {s.dropOff.toLocaleString()} dropped off
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      )}
    </Loading>
  );
}

/* ---------------- Journeys ---------------- */

export function JourneyView({ days }: { days: number }) {
  const q = useReport<JourneyReport>('journeys', days);
  return (
    <Loading q={q}>
      {(j) => (
        <div className="grid gap-5 xl:grid-cols-2">
          <Panel title="Where visits start" hint="The first page of each visit.">
            <BarList items={j.entryPages.map((e) => ({ value: e.path, count: e.sessions }))} />
          </Panel>
          <Panel title="Most common paths" hint="The first pages of a visit, in order.">
            {j.topPaths.length === 0 ? (
              <p className="text-sm text-muted">No multi-page visits yet.</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {j.topPaths.map((p) => (
                  <li key={p.steps.join('>')} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 flex-wrap items-center gap-1">
                      {p.steps.map((s, i) => (
                        <span key={i} className="flex items-center gap-1">
                          {i > 0 && <ArrowRight className="size-3 text-muted" aria-label="then" />}
                          <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs">{s}</code>
                        </span>
                      ))}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{p.sessions}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          <Panel title="Where people go next" hint="From one page to the next within a visit." className="xl:col-span-2">
            <ReportTable head={[{ label: 'From' }, { label: 'To' }, { label: 'Times', right: true }]} rows={j.nextPages.map((t) => [mono(t.from), mono(t.to), t.count.toLocaleString()])} />
          </Panel>
        </div>
      )}
    </Loading>
  );
}

/* ---------------- Property interest ---------------- */

export function ProductView({ days }: { days: number }) {
  const q = useReport<ProductReport>('products', days);
  return (
    <Loading q={q}>
      {(p) => (
        <div className="grid gap-5 xl:grid-cols-3">
          <Panel title="Parts of the site" hint="Page views by section.">
            <BarList items={p.sections.map((s) => ({ value: s.label, count: s.views }))} />
          </Panel>
          <Panel title="Property pages" hint="Enquiry = the visit sent an enquiry after viewing the page." className="xl:col-span-2">
            <ReportTable
              minWidth={720}
              head={[{ label: 'Page' }, { label: 'Views', right: true }, { label: 'Visits', right: true }, { label: 'Avg. time', right: true }, { label: 'Scrolled', right: true }, { label: 'Enquiries', right: true }, { label: 'Rate', right: true }]}
              rows={p.pages.map((x) => [
                mono(x.path),
                x.views.toLocaleString(),
                x.sessions.toLocaleString(),
                duration(x.avgTimeSeconds),
                x.avgScrollPct === null ? '—' : `${x.avgScrollPct}%`,
                x.conversions,
                <span className={x.conversionRate >= 5 ? 'font-semibold text-success' : undefined}>{x.conversionRate}%</span>,
              ])}
            />
          </Panel>
        </div>
      )}
    </Loading>
  );
}

/* ---------------- Campaigns ---------------- */

export function CampaignView({ days }: { days: number }) {
  const me = useSessionStore((s) => s.me);
  const q = useReport<CampaignReport>('campaigns', days);
  return (
    <Loading q={q}>
      {(c) => (
        <div className="flex flex-col gap-5">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ['Visits from campaigns', c.totals.sessions],
              ['Calls & WhatsApp', c.totals.contactClicks],
              ['Enquiries sent', c.totals.enquiriesSent],
              ['Leads', c.totals.leads],
            ].map(([label, value]) => (
              <Card key={label as string} className="p-4">
                <p className="text-xs text-muted">{label}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-primary">{Number(value).toLocaleString()}</p>
              </Card>
            ))}
          </div>
          <Panel title="Campaign performance" hint="Visits count the campaign a visit arrived with (utm_campaign). Leads are enquiries that carried it.">
            {hasPermission(me, 'campaigns.read') && (
              <p className="mb-3 text-xs">
                <Link to="/campaigns" className="font-medium text-primary hover:underline">Manage campaigns and copy their links →</Link>
              </p>
            )}
            <ReportTable
              minWidth={980}
              head={[{ label: 'Campaign' }, { label: 'Source / medium' }, { label: 'Visits', right: true }, { label: 'Bounce', right: true }, { label: 'Avg. visit', right: true }, { label: 'Calls & WhatsApp', right: true }, { label: 'Enquiries', right: true }, { label: 'Leads', right: true }, { label: 'Won', right: true }, { label: 'Conversion', right: true }]}
              rows={c.campaigns.map((x) => [
                mono(x.campaign),
                <span className="text-xs">{[x.source, x.medium].filter(Boolean).join(' / ') || '—'}</span>,
                x.sessions.toLocaleString(),
                x.sessions ? `${x.bounceRate}%` : '—',
                x.sessions ? duration(x.avgSessionSeconds) : '—',
                x.contactClicks,
                x.enquiriesSent,
                <strong>{x.leads}</strong>,
                x.leadsWon,
                x.sessions ? `${x.conversionRate}%` : '—',
              ])}
            />
          </Panel>
        </div>
      )}
    </Loading>
  );
}
