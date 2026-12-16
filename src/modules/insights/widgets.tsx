import { useQuery } from '@tanstack/react-query';
import { TimeSeriesChart } from '@/components/charts/time-series-chart';
import { Skeleton } from '@/components/data/skeleton';
import { Card } from '@/components/ui/card';
import { ApiError, api, errorMessage } from '@/lib/api';
import { useStickyColumn } from '@/components/data/data-table';
import { cn } from '@/lib/utils';

export type WidgetType = 'kpi' | 'status' | 'bars' | 'series' | 'table';
export interface Source {
  key: string;
  label: string;
  group: string;
  type: WidgetType;
  description: string;
}
export interface Widget {
  id?: string;
  source: string;
  title?: string;
  days: number;
  size: 'sm' | 'md' | 'lg';
}
interface PageRow {
  path: string;
  views: number;
  exits: number;
  exitRate: number;
  avgTimeSeconds: number;
  avgScrollPct: number | null;
}
interface Data {
  value?: number;
  unit?: 'seconds' | 'percent';
  items?: { value: string; count: number }[];
  series?: { date: string; value: number }[];
  rows?: PageRow[];
}

export const RANGES = [
  { days: 1, label: 'Today' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: '12 months' },
];
/** Sources that show the current state, not a period. */
const NOW_SOURCES = new Set(['leads.new', 'leads.by_status', 'content.status']);

export const rangeLabel = (d: number) => RANGES.find((r) => r.days === d)?.label ?? `${d} days`;

export function duration(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  return m < 60 ? `${m}m ${sec % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}
const label = (v: string) => v.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

export function BarList({ items }: { items: { value: string; count: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  if (items.length === 0) return <p className="text-sm text-muted">No data yet.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((i) => (
        <li key={i.value} className="flex flex-col gap-1">
          <div className="flex justify-between gap-2 text-sm">
            <span className="truncate">{label(i.value)}</span>
            <span className="font-semibold tabular-nums">{i.count.toLocaleString()}</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-muted">
            <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(i.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PagesTable({ rows, exits }: { rows: PageRow[]; exits?: boolean }) {
  const sticky = useStickyColumn();
  if (rows.length === 0) return <p className="text-sm text-muted">No visits yet.</p>;
  return (
    <div className="relative overflow-x-auto" onScroll={sticky.onScroll}>
      <table className="w-full min-w-[480px] text-sm">
        <thead className="text-left text-xs text-muted">
          <tr>
            <th className={cn('py-1.5 pr-2 font-medium', sticky.head({ bg: 'bg-surface' }), 'left-0')}>Page</th>
            <th className="px-2 text-right font-medium">Views</th>
            <th className="px-2 text-right font-medium">Avg. time</th>
            <th className="px-2 text-right font-medium">Scrolled</th>
            <th className="pl-2 text-right font-medium">{exits ? 'Exits' : 'Exit rate'}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.path}>
              <td className={cn('max-w-56 truncate py-1.5 pr-2 font-mono text-xs', sticky.body({ bg: 'bg-surface' }), 'left-0')} title={r.path}>{r.path}</td>
              <td className="px-2 text-right tabular-nums">{r.views.toLocaleString()}</td>
              <td className="px-2 text-right tabular-nums">{duration(r.avgTimeSeconds)}</td>
              <td className="px-2 text-right tabular-nums">{r.avgScrollPct === null ? '—' : `${r.avgScrollPct}%`}</td>
              <td className={cn('pl-2 text-right tabular-nums', r.exitRate >= 70 && 'font-semibold text-danger')}>{exits ? `${r.exits} (${r.exitRate}%)` : `${r.exitRate}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One dashboard tile: loads its data with the viewer's own permissions. */
export function WidgetCard({ widget, source, actions }: { widget: Widget; source: Source | undefined; actions?: React.ReactNode }) {
  const q = useQuery({
    queryKey: ['insights', 'data', widget.source, widget.days],
    queryFn: () => api<Data>('/insights/data', { query: { source: widget.source, days: widget.days }, background: true }),
    enabled: Boolean(source),
    refetchInterval: 120_000,
  });
  const span = widget.size === 'lg' ? 'md:col-span-2 xl:col-span-3' : widget.size === 'md' ? 'md:col-span-2' : '';
  const title = widget.title || source?.label || widget.source;
  const d = q.data;
  return (
    <Card className={cn('flex min-h-36 flex-col gap-3 p-4', span)}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{title}</h3>
          <p className="text-xs text-muted">{NOW_SOURCES.has(widget.source) ? 'Right now' : rangeLabel(widget.days)}</p>
        </div>
        {actions}
      </div>
      {!source ? (
        <p className="text-sm text-muted">You don’t have access to this data.</p>
      ) : q.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : q.isError ? (
        <p className="text-sm text-danger">{q.error instanceof ApiError && q.error.status === 403 ? 'You don’t have access to this data.' : errorMessage(q.error)}</p>
      ) : source.type === 'kpi' ? (
        <p className="text-3xl font-bold tabular-nums text-primary">
          {d?.unit === 'seconds' ? duration(d.value ?? 0) : d?.unit === 'percent' ? `${d.value ?? 0}%` : (d?.value ?? 0).toLocaleString()}
        </p>
      ) : source.type === 'status' ? (
        <div className="flex flex-wrap gap-2">
          {(d?.items ?? []).map((i) => (
            <span key={i.value} className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold">
              {label(i.value)}
              <span className="rounded-full bg-primary/10 px-1.5 text-primary tabular-nums">{i.count}</span>
            </span>
          ))}
        </div>
      ) : source.type === 'bars' ? (
        <BarList items={(d?.items ?? []).slice(0, 8)} />
      ) : source.type === 'series' ? (
        <TimeSeriesChart
          label={title}
          bucket="day"
          variant={widget.days > 31 ? 'lines' : 'columns'}
          height={160}
          series={[{ key: 'v', label: title, color: 'var(--chart-1)' }]}
          buckets={(d?.series ?? []).map((x) => ({ start: x.date, values: { v: x.value } }))}
        />
      ) : (
        <PagesTable rows={d?.rows ?? []} exits={widget.source === 'web.exit_pages'} />
      )}
    </Card>
  );
}
