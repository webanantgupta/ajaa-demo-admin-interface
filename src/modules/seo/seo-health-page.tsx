import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Info, Search, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { PageSkeleton } from '@/components/data/skeleton';
import { StatusPill, type PillTone } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api, errorMessage } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { WEBSITE } from '../content/use-types';
import { SearchSnippet } from './search-snippet';

type Level = 'error' | 'warning' | 'info';
interface Issue {
  level: Level;
  code: string;
  message: string;
}
interface Row {
  id: string;
  type: string;
  typeLabel: string;
  name: string;
  url: string;
  publishedAt: string | null;
  hasUnpublishedChanges: boolean;
  title: string | null;
  titleAuto: boolean;
  description: string | null;
  descriptionAuto: boolean;
  noindex: boolean;
  canonical: string | null;
  inSitemap: boolean;
  issues: Issue[];
}
interface Report {
  generatedAt: string;
  summary: { pages: number; indexable: number; errors: number; warnings: number; redirects: number };
  rows: Row[];
}

const LEVEL: Record<Level, { tone: PillTone; label: string; Icon: typeof Info }> = {
  error: { tone: 'red', label: 'Fix', Icon: XCircle },
  warning: { tone: 'amber', label: 'Improve', Icon: AlertTriangle },
  info: { tone: 'blue', label: 'Note', Icon: Info },
};
const FILTERS = [
  ['problems', 'Needs work'],
  ['all', 'All pages'],
  ['hidden', 'Hidden from search'],
] as const;
type Filter = (typeof FILTERS)[number][0];

const worst = (r: Row): Level | null => (r.issues.some((i) => i.level === 'error') ? 'error' : r.issues.some((i) => i.level === 'warning') ? 'warning' : null);

/**
 * SEO health of the published website: every page with how it looks in Google and what to fix.
 * Read-only; each row links to the editor. Data: GET /cms/seo (the published copies).
 */
export function SeoHealthPage() {
  const report = useQuery({ queryKey: ['cms', 'seo'], queryFn: () => api<Report>('/cms/seo') });
  const [filter, setFilter] = useState<Filter>('problems');
  const [q, setQ] = useState('');

  const rows = useMemo(() => {
    const all = report.data?.rows ?? [];
    const needle = q.trim().toLowerCase();
    const rank = (r: Row) => (worst(r) === 'error' ? 0 : worst(r) === 'warning' ? 1 : 2);
    return all
      .filter((r) => (filter === 'problems' ? worst(r) !== null : filter === 'hidden' ? r.noindex || !r.inSitemap : true))
      .filter((r) => !needle || `${r.name} ${r.url} ${r.title ?? ''}`.toLowerCase().includes(needle))
      .sort((a, b) => rank(a) - rank(b) || a.url.localeCompare(b.url));
  }, [report.data, filter, q]);

  if (report.isPending) return <PageSkeleton cards={3} />;
  if (report.isError) return <p className="py-16 text-center text-sm text-danger">{errorMessage(report.error)}</p>;
  const s = report.data.summary;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="SEO health"
        description={`How every published page appears in Google, and what to improve. Checked ${formatDateTime(report.data.generatedAt)}; changes show after you publish.`}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="Published pages" value={s.pages} />
        <Stat label="Open to Google" value={s.indexable} hint="Pages search engines may list." />
        <Stat label="To fix" value={s.errors} tone={s.errors ? 'red' : 'green'} />
        <Stat label="To improve" value={s.warnings} tone={s.warnings ? 'amber' : 'green'} />
        <Stat label="Redirects" value={s.redirects} link={{ to: '/content/redirects', label: 'Manage' }} />
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Pages</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Show" className="flex gap-1 rounded-lg border p-1">
              {FILTERS.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={cn('rounded-md px-3 py-1.5 text-sm', filter === key ? 'bg-primary text-primary-foreground' : 'hover:bg-surface-muted')}>
                  {label}
                </button>
              ))}
            </div>
            <label className="relative">
              <span className="sr-only">Search pages</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or address" className="w-64 pl-9" />
            </label>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {rows.length === 0 && <p className="py-10 text-center text-sm text-muted">{filter === 'problems' ? 'Nothing to fix. Every published page is in good shape.' : 'No pages match.'}</p>}
          {rows.map((r) => (
            <article key={r.id} className="grid gap-4 rounded-xl border p-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/content/${r.type}/${r.id}`} className="font-semibold text-primary hover:underline">
                    {r.name}
                  </Link>
                  <StatusPill tone="grey" sub>
                    {r.typeLabel}
                  </StatusPill>
                  {r.inSitemap ? (
                    <StatusPill tone="green" sub>
                      Open to Google
                    </StatusPill>
                  ) : (
                    <StatusPill tone="orange" sub>
                      Hidden
                    </StatusPill>
                  )}
                </div>
                <SearchSnippet
                  siteName={BRAND.name}
                  url={`${WEBSITE}${r.url}`}
                  title={r.title ?? ''}
                  description={r.description ?? ''}
                  autoTitle={r.titleAuto ? 'Written automatically from the name, type and locality' : undefined}
                  autoDescription={r.descriptionAuto ? 'Written automatically from the facts (configuration, locality, price)' : undefined}
                  noindex={r.noindex}
                />
              </div>
              <ul className="flex flex-col gap-2">
                {r.issues.length === 0 && <li className="text-sm text-emerald-700 dark:text-emerald-300">No issues.</li>}
                {r.issues.map((i) => {
                  const { tone, label, Icon } = LEVEL[i.level];
                  return (
                    <li key={i.code} className="flex items-start gap-2 text-sm">
                      <Icon className={cn('mt-0.5 size-4 shrink-0', i.level === 'error' ? 'text-danger' : i.level === 'warning' ? 'text-amber-600' : 'text-sky-600')} aria-hidden />
                      <span>
                        <StatusPill tone={tone} sub>
                          {label}
                        </StatusPill>{' '}
                        {i.message}
                      </span>
                    </li>
                  );
                })}
                <li className="pt-1">
                  <Link to={`/content/${r.type}/${r.id}`} className="text-sm font-semibold text-primary hover:underline">
                    Edit {r.typeLabel.toLowerCase()} →
                  </Link>
                </li>
              </ul>
            </article>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, tone, hint, link }: { label: string; value: number; tone?: 'red' | 'amber' | 'green'; hint?: string; link?: { to: string; label: string } }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-1 pt-5">
        <span className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</span>
        <span className={cn('text-3xl font-bold tabular-nums', tone === 'red' && 'text-danger', tone === 'amber' && 'text-amber-600', tone === 'green' && 'text-emerald-600')}>{value}</span>
        {hint && <span className="text-xs text-muted">{hint}</span>}
        {link && (
          <Link to={link.to} className="text-xs font-semibold text-primary hover:underline">
            {link.label} →
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
