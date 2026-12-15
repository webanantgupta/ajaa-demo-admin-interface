import { ArrowLeft } from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink } from 'react-router';
import { BrandMark } from '@/components/brand';
import { PublicFooter } from '@/components/site-footer';
import { BRAND, POLICY_LINKS } from '@/lib/brand';
import { cn } from '@/lib/utils';
import { useSessionStore } from '@/stores/session-store';
import type { Policy } from './policies';

/** Public policy page: brand bar, hero with policy tabs, "On this page" index, then the text. */
export function PolicyPage({ policy }: { policy: Policy }) {
  const signedIn = useSessionStore((s) => s.status === 'signed-in');

  useEffect(() => {
    document.title = `${policy.title} · ${BRAND.name}`;
  }, [policy.title]);

  return (
    <div className="flex min-h-dvh flex-col gap-4 bg-background px-4 py-4 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandMark className="size-9" />
          <span className="leading-tight">
            <span className="block text-sm font-bold text-primary">{BRAND.name}</span>
            <span className="hidden text-xs text-muted sm:block">{BRAND.product}</span>
          </span>
        </Link>
        <Link
          to={signedIn ? '/' : '/login'}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {signedIn ? 'Back to app' : 'Sign in'}
        </Link>
      </header>

      <section className="relative overflow-hidden rounded-2xl bg-[#121313] px-5 py-7 text-white sm:px-10 sm:py-9">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full border-[2.5rem] border-accent/10"
        />
        <span className="text-xs font-semibold tracking-widest text-accent uppercase">Legal</span>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{policy.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#d9d2c4]">{policy.summary}</p>
        <p className="mt-2 text-xs text-[#a89f8e]">Last updated: {policy.updated}</p>
        <nav aria-label="Policies" className="relative mt-5 flex flex-wrap gap-2">
          {POLICY_LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cn(
                  'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  isActive
                    ? 'border-accent bg-accent text-accent-foreground'
                    : 'border-white/15 bg-white/5 text-[#e6dfd1] hover:bg-white/15 hover:text-white',
                )
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
      </section>

      <div className="grid flex-1 items-start gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="rounded-xl border bg-surface p-3 lg:sticky lg:top-4">
          <h2 className="px-2 pb-2 text-xs font-bold tracking-wider text-muted uppercase">
            On this page
          </h2>
          <ol className="flex flex-col">
            {policy.sections.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex gap-2 rounded-md px-2 py-1.5 text-sm text-muted hover:bg-surface-muted hover:text-foreground"
                >
                  <span className="text-xs font-bold text-primary tabular-nums">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </aside>

        <article className="policy-doc rounded-xl border bg-surface px-5 py-6 text-sm leading-relaxed text-muted sm:px-8">
          <div className="max-w-3xl text-foreground">{policy.intro}</div>
          {policy.sections.map((s, i) => (
            <section key={s.id} id={s.id} className="mt-5 max-w-3xl scroll-mt-4 border-t pt-5">
              <h2 className="mb-2 flex items-center gap-2.5 text-base font-bold text-foreground">
                <span
                  aria-hidden
                  className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs text-primary"
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                {s.title}
              </h2>
              {s.body}
            </section>
          ))}
        </article>
      </div>

      <PublicFooter />
    </div>
  );
}
