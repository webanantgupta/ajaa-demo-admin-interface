import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { PageSkeleton } from '@/components/data/skeleton';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { api, errorMessage } from '@/lib/api';
import type { EntryList, TypeOverview } from '@/lib/types';

/** Same groups as the API's content types (src/modules/cms/types/definitions.ts). */
const GROUPS = ['Properties', 'Pages', 'Company', 'Website'];

/** Every kind of website content, with what is live, in draft or changed. */
export function ContentOverviewPage() {
  const overview = useQuery({ queryKey: ['cms', 'overview'], queryFn: () => api<TypeOverview[]>('/cms/overview') });
  if (overview.isPending) return <PageSkeleton cards={3} />;
  if (overview.isError) return <p className="py-16 text-center text-sm text-danger">{errorMessage(overview.error)}</p>;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Website content" description="Everything on the website. Publishing rebuilds the website within a few minutes." />
      {GROUPS.map((g) => (
        <section key={g} id={g.toLowerCase()} className="flex scroll-mt-20 flex-col gap-3">
          <h2 className="text-sm font-bold tracking-wider text-muted uppercase">{g}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {overview.data
              .filter((t) => t.group === g)
              .map((t) => (
                <TypeCard key={t.type} t={t} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function TypeCard({ t }: { t: TypeOverview }) {
  // Singletons open straight in the editor.
  const single = useQuery({
    queryKey: ['cms', 'entries', t.type, 'single'],
    queryFn: () => api<EntryList>('/cms/entries', { query: { type: t.type, pageSize: 1 } }),
    enabled: t.kind === 'singleton',
  });
  const to = t.kind === 'singleton' && single.data?.items[0] ? `/content/${t.type}/${single.data.items[0].id}` : `/content/${t.type}`;
  return (
    <Link to={to}>
      <Card className="flex h-full flex-col gap-2 p-4 transition-colors hover:border-primary/40">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold text-primary">{t.label}</h3>
          <ArrowRight className="size-4 text-muted" aria-hidden />
        </div>
        <p className="text-sm text-muted">{t.description}</p>
        <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
          <StatusPill tone="green" sub>
            {t.published} live
          </StatusPill>
          {t.changed > 0 && (
            <StatusPill tone="amber" sub>
              {t.changed} with unpublished changes
            </StatusPill>
          )}
          {t.draft > 0 && (
            <StatusPill tone="grey" sub>
              {t.draft} draft
            </StatusPill>
          )}
          {t.inReview > 0 && (
            <StatusPill tone="purple" sub>
              {t.inReview} in review
            </StatusPill>
          )}
        </div>
      </Card>
    </Link>
  );
}
