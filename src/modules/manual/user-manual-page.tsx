import { ArrowRight, ExternalLink, Lightbulb, Printer, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { WEBSITE } from '@/modules/content/use-types';
import { MANUAL, type ManualSection } from './manual-content';

const anchor = (id: string) => `manual-${id}`;

/** Every word of the section, for the search box. */
const haystack = (s: ManualSection) =>
  [s.title, s.group, s.summary, ...(s.steps ?? []), ...(s.tips ?? [])].join(' ').toLowerCase();

export function UserManualPage() {
  const [query, setQuery] = useState('');

  const sections = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? MANUAL.filter((s) => words.every((w) => haystack(s).includes(w))) : MANUAL;
  }, [query]);

  const groups = useMemo(() => {
    const out = new Map<string, ManualSection[]>();
    for (const s of sections) out.set(s.group, [...(out.get(s.group) ?? []), s]);
    return [...out.entries()];
  }, [sections]);

  const jump = (id: string) => document.getElementById(anchor(id))?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="User manual"
        description="What each screen is for, and how to do the everyday jobs."
        actions={
          <Button variant="outline" onClick={() => window.print()} className="print:hidden">
            <Printer className="size-4" aria-hidden /> Print
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="print:hidden">
          <div className="flex flex-col gap-3 lg:sticky lg:top-20">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search the manual"
                aria-label="Search the manual"
                maxLength={80}
                className="pl-9"
              />
            </div>
            <nav aria-label="Manual contents" className="flex max-h-[calc(100vh-12rem)] flex-col gap-3 overflow-y-auto rounded-lg border bg-surface p-3">
              {groups.length === 0 && <p className="text-sm text-muted">Nothing matches “{query}”.</p>}
              {groups.map(([group, items]) => (
                <div key={group}>
                  <p className="px-2 pb-1 text-[11px] font-bold tracking-wider text-muted uppercase">{group}</p>
                  <ul>
                    {items.map((s) => (
                      <li key={s.id}>
                        <button type="button" onClick={() => jump(s.id)} className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-muted">
                          {s.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-5">
          {sections.length === 0 && (
            <Card>
              <CardContent className="pt-5 text-sm text-muted">No section matches your search. Try another word.</CardContent>
            </Card>
          )}
          {sections.map((s) => (
            <SectionCard key={s.id} section={s} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SectionCard({ section: s }: { section: ManualSection }) {
  return (
    <Card id={anchor(s.id)} className="scroll-mt-20 break-inside-avoid-page">
      <CardHeader>
        <p className="text-xs font-semibold tracking-wider text-muted uppercase">{s.group}</p>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <CardTitle className="text-lg text-primary">{s.title}</CardTitle>
          <div className="flex flex-wrap items-center gap-4 print:hidden">
            {s.sitePath && (
              <a href={`${WEBSITE}${s.sitePath}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                View on the website <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
            {s.path && (
              <Link to={s.path} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                Open this screen <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            )}
          </div>
        </div>
        <p className="text-sm leading-relaxed">{s.summary}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {s.steps && s.steps.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold">How to</h3>
            <ol className="flex flex-col gap-2">
              {s.steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {s.tips && s.tips.length > 0 && (
          <div className="rounded-lg border border-warning/30 bg-warning/10 p-4">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Lightbulb className="size-4" aria-hidden /> Good to know
            </h3>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed">
              {s.tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
