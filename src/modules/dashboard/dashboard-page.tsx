import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bug, CalendarDays, Inbox, Sparkles, TrendingUp } from 'lucide-react';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { Link } from 'react-router';
import { DonutChart } from '@/components/charts/donut-chart';
import { TimeSeriesChart } from '@/components/charts/time-series-chart';
import { PageSkeleton } from '@/components/data/skeleton';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { LeadStatus, LeadSummary } from '@/lib/types';
import { CAREER_TOPIC, LEAD_STATUSES, leadTitle, sourceLabel, statusInfo, topicLabel } from '../leads/lead-labels';

const STATUS_COLORS: Record<LeadStatus, string> = {
  new: 'var(--chart-1)',
  contacted: 'var(--chart-2)',
  qualified: 'var(--chart-5)',
  site_visit_scheduled: 'var(--chart-4)',
  negotiation: 'var(--chart-5)',
  won: 'var(--chart-3)',
  lost: 'var(--muted)',
  spam: 'var(--danger)',
};

function Kpi({ label, value, icon: Icon, to }: { label: string; value: number; icon: typeof Inbox; to?: string }) {
  const body = (
    <Card className="flex items-center gap-4 p-5 transition-colors hover:border-primary/40">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <div>
        <div className="text-2xl font-bold tabular-nums">{value.toLocaleString()}</div>
        <div className="text-sm text-muted">{label}</div>
      </div>
    </Card>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

/** Lead numbers at a glance: today/7/30 days, unhandled, trend, status mix, sources, latest. */
export function DashboardPage() {
  const summary = useQuery({ queryKey: ['leads', 'summary'], queryFn: () => api<LeadSummary>('/leads/summary') });
  const me = useSessionStore((st) => st.me);
  const crashes = useQuery({
    queryKey: ['crashes', 'summary'],
    queryFn: () => api<{ open: number }>('/crash-reports/summary', { background: true }),
    enabled: hasPermission(me, 'audit.read'),
    refetchInterval: 60_000,
  });
  if (summary.isPending) return <PageSkeleton cards={3} />;
  if (summary.isError) return <p className="py-16 text-center text-sm text-danger">{errorMessage(summary.error)}</p>;
  const s = summary.data;
  const maxSource = Math.max(1, ...s.bySource.map((x) => x.count));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" description="Website enquiries and how the team is handling them." />
      {(crashes.data?.open ?? 0) > 0 && (
        <Link to="/crash-reports" className="flex items-center gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm hover:bg-danger/10">
          <Bug className="size-5 text-danger" aria-hidden />
          <span className="flex-1">
            <strong className="text-danger">{crashes.data!.open} open crash report{crashes.data!.open === 1 ? '' : 's'}</strong> — see the exact error and mark it resolved.
          </span>
          <ArrowRight className="size-4 text-danger" aria-hidden />
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="New today" value={s.totals.today} icon={Sparkles} />
        <Kpi label="Last 7 days" value={s.totals.week} icon={CalendarDays} />
        <Kpi label="Last 30 days" value={s.totals.month} icon={TrendingUp} />
        <Kpi label="Waiting for first contact" value={s.totals.unhandled} icon={Inbox} to="/leads?status=new" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Leads per day · last 30 days</CardTitle>
          </CardHeader>
          <CardContent>
            <TimeSeriesChart
              label="Leads received per day over the last 30 days"
              bucket="day"
              variant="columns"
              series={[{ key: 'leads', label: 'Leads', color: 'var(--chart-1)' }]}
              buckets={s.series.map((d) => ({ start: d.date, values: { leads: d.count } }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>By status</CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart
              label="Leads by status"
              totalLabel="leads"
              segments={LEAD_STATUSES.map((x) => ({ key: x.key, label: x.label, color: STATUS_COLORS[x.key] }))}
              values={s.byStatus}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Sources and topics · last 30 days</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {s.bySource.length === 0 && <p className="text-sm text-muted">No leads in the last 30 days.</p>}
            <ul className="flex flex-col gap-3">
              {s.bySource.map((x) => (
                <li key={x.value} className="flex flex-col gap-1">
                  <div className="flex justify-between text-sm">
                    <span className="capitalize">{sourceLabel(x.value)}</span>
                    <span className="font-semibold tabular-nums">{x.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-muted">
                    <div className="h-2 rounded-full bg-primary" style={{ width: `${(x.count / maxSource) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            {s.byTopic.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {s.byTopic.map((t) => (
                  <Link key={t.value} to={t.value === CAREER_TOPIC ? '/career-leads' : `/leads?topic=${encodeURIComponent(t.value)}`} className="rounded-full border px-3 py-1 text-xs font-semibold text-muted hover:border-primary/50 hover:text-primary">
                    {topicLabel(t.value)} · {t.count}
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Latest leads</CardTitle>
            <Link to="/leads" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              All leads <ArrowRight className="size-4" aria-hidden />
            </Link>
          </CardHeader>
          <CardContent>
            {s.recent.length === 0 ? (
              <p className="text-sm text-muted">No leads yet.</p>
            ) : (
              <ul className="divide-y">
                {s.recent.map((l) => (
                  <li key={l.id}>
                    <Link to={`/leads/${l.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-primary">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{leadTitle(l)}</span>
                        <span className="block text-xs text-muted">
                          {l.displayNumber} · {topicLabel(l.topic)} · {formatDateTime(l.createdAt)}
                        </span>
                      </span>
                      <StatusPill tone={statusInfo(l.status).tone}>{statusInfo(l.status).label}</StatusPill>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
