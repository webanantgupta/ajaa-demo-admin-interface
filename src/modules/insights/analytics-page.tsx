import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { TimeSeriesChart } from '@/components/charts/time-series-chart';
import { PageSkeleton } from '@/components/data/skeleton';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { api, errorMessage } from '@/lib/api';
import { useListParams } from '@/lib/list-params';
import { CampaignView, FunnelView, JourneyView, Panel, ProductView } from './analytics-views';
import { BarList, duration, PagesTable, RANGES } from './widgets';

interface Report {
  days: number;
  overview: { views: number; sessions: number; visitors: number; bounceRate: number; avgSessionSeconds: number; avgTimeOnPageSeconds: number };
  series: { date: string; views: number; sessions: number; conversions: number }[];
  pages: { path: string; views: number; entries: number; exits: number; exitRate: number; avgTimeSeconds: number; avgScrollPct: number | null }[];
  utmSource: { value: string; sessions: number }[];
  utmMedium: { value: string; sessions: number }[];
  utmCampaign: { value: string; sessions: number }[];
  referrers: { value: string; sessions: number }[];
  devices: { value: string; sessions: number }[];
  countries: { value: string; sessions: number }[];
  browsers: { value: string; sessions: number }[];
  sessionLengths: { value: string; sessions: number }[];
  events: Record<string, number>;
}

const VIEWS = [
  { key: 'overview', label: 'Overview' },
  { key: 'funnels', label: 'Funnels' },
  { key: 'journeys', label: 'Journeys' },
  { key: 'products', label: 'Property interest' },
  { key: 'campaigns', label: 'Campaigns' },
] as const;
type View = (typeof VIEWS)[number]['key'];

const asItems = (x: { value: string; sessions: number }[]) => x.map((i) => ({ value: i.value, count: i.sessions }));

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-primary">{value}</p>
      {hint && <p className="text-[11px] text-muted">{hint}</p>}
    </Card>
  );
}

/**
 * Website visitors: how many, where from (UTM, referrers), how long they stay, how far
 * they scroll and which pages they leave from. Cookie-less; no IP addresses stored.
 */
export function AnalyticsPage() {
  const lp = useListParams();
  const days = Number(lp.params.get('days') ?? 30) || 30;
  const view = (VIEWS.find((v) => v.key === lp.params.get('view'))?.key ?? 'overview') as View;
  const report = useQuery({
    queryKey: ['analytics', days],
    queryFn: () => api<Report>('/analytics/report', { query: { days } }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
    enabled: view === 'overview',
  });
  const r = report.data;
  const stuck = r ? [...r.pages].filter((p) => p.views >= 3).sort((a, b) => b.exitRate - a.exitRate).slice(0, 8) : [];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Website analytics" description="Who visits the website: sources and campaigns, the way to an enquiry, property interest and journeys. No cookies, no IP addresses stored." />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <FilterCapsules label="View" active={view} onSelect={(k) => lp.update({ view: k === 'overview' ? null : k })} items={VIEWS.map((v) => ({ key: v.key, label: v.label, count: undefined }))} />
        <FilterCapsules
          label="Period"
          active={String(days)}
          onSelect={(k) => lp.update({ days: k === 'all' ? null : k })}
          items={RANGES.map((x) => ({ key: String(x.days), label: x.label, count: undefined }))}
        />
      </div>
      {view === 'funnels' ? (
        <FunnelView days={days} funnel={lp.params.get('funnel') ?? 'enquiry'} onFunnel={(k) => lp.update({ funnel: k === 'enquiry' ? null : k })} />
      ) : view === 'journeys' ? (
        <JourneyView days={days} />
      ) : view === 'products' ? (
        <ProductView days={days} />
      ) : view === 'campaigns' ? (
        <CampaignView days={days} />
      ) : report.isPending ? (
        <PageSkeleton cards={3} />
      ) : report.isError ? (
        <p className="py-16 text-center text-sm text-danger">{errorMessage(report.error)}</p>
      ) : (
        r && (
          <>
            <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
              <Kpi label="Visitors" value={r.overview.visitors.toLocaleString()} hint="Unique per day, summed" />
              <Kpi label="Visits" value={r.overview.sessions.toLocaleString()} />
              <Kpi label="Page views" value={r.overview.views.toLocaleString()} />
              <Kpi label="Avg. visit length" value={duration(r.overview.avgSessionSeconds)} hint="How long people stay" />
              <Kpi label="Avg. time on a page" value={duration(r.overview.avgTimeOnPageSeconds)} />
              <Kpi label="Bounce rate" value={`${r.overview.bounceRate}%`} hint="Left after one page" />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Kpi label="Enquiries sent" value={(r.events.enquiry_sent ?? 0).toLocaleString()} hint="Pop-up, property and contact forms" />
              <Kpi label="Properties saved" value={(r.events.favourite_add ?? 0).toLocaleString()} hint="Taps on the heart" />
              <Kpi label="Calls &amp; WhatsApp" value={((r.events.call_click ?? 0) + (r.events.whatsapp_click ?? 0)).toLocaleString()} hint="Taps on phone and WhatsApp links" />
            </div>
            <Panel title="Visits and page views per day">
              <TimeSeriesChart
                label="Visits and page views per day"
                bucket="day"
                variant="lines"
                series={[
                  { key: 'sessions', label: 'Visits', color: 'var(--chart-1)' },
                  { key: 'views', label: 'Page views', color: 'var(--chart-2)' },
                  { key: 'conversions', label: 'Enquiries', color: 'var(--chart-3)' },
                ]}
                buckets={r.series.map((x) => ({ start: x.date, values: { sessions: x.sessions, views: x.views, conversions: x.conversions } }))}
              />
            </Panel>
            <div className="grid gap-5 xl:grid-cols-2">
              <Panel title="Top pages">
                <PagesTable rows={r.pages.slice(0, 12)} />
              </Panel>
              <Panel title="Where visitors leave (stuck pages)">
                <p className="mb-3 text-xs text-muted">Pages with at least 3 views, by share of visits that ended there. High exit rate with low scroll often means the page loses people.</p>
                <PagesTable rows={stuck} exits />
              </Panel>
            </div>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              <Panel title="Campaign source (utm_source)"><BarList items={asItems(r.utmSource)} /></Panel>
              <Panel title="Medium (utm_medium)"><BarList items={asItems(r.utmMedium)} /></Panel>
              <Panel title="Campaign (utm_campaign)"><BarList items={asItems(r.utmCampaign)} /></Panel>
              <Panel title="Referring sites"><BarList items={asItems(r.referrers)} /></Panel>
              <Panel title="Devices"><BarList items={asItems(r.devices)} /></Panel>
              <Panel title="Countries"><BarList items={asItems(r.countries)} /></Panel>
              <Panel title="Browsers"><BarList items={asItems(r.browsers)} /></Panel>
              <Panel title="How long visits last"><BarList items={asItems(r.sessionLengths)} /></Panel>
            </div>
          </>
        )
      )}
    </div>
  );
}
