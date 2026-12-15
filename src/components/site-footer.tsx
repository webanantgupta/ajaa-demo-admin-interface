import { NavLink } from 'react-router';
import { BrandMark } from './brand';
import { BRAND, POLICY_LINKS } from '@/lib/brand';
import { cn } from '@/lib/utils';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn('rounded-sm hover:text-white hover:underline', isActive && 'text-accent');

/** Dark footer bar for the sign-in and policy pages: brand + tagline, then the legal links. */
export function PublicFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        'flex flex-col gap-3 rounded-2xl bg-[#121313] px-5 py-3.5 text-sm text-[#d9d2c4] sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <BrandMark className="size-7" />
        <span>
          {BRAND.name} {new Date().getFullYear()}
        </span>
        <span aria-hidden>·</span>
        <em className="font-serif text-accent">{BRAND.tagline}</em>
      </div>
      <nav aria-label="Legal and help" className="flex flex-wrap gap-x-5 gap-y-1">
        {POLICY_LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} className={linkClass}>
            {l.short}
          </NavLink>
        ))}
        <a
          href={`mailto:${BRAND.supportEmail}`}
          className="rounded-sm hover:text-white hover:underline"
        >
          Help
        </a>
      </nav>
    </footer>
  );
}

/** Footer under the signed-in pages: copyright on the left, policy links on the right. */
export function AppFooter() {
  return (
    <footer className="flex flex-col items-center gap-2 border-t bg-surface px-6 py-4 text-xs text-muted sm:flex-row sm:justify-between">
      <span>
        © {new Date().getFullYear()} {BRAND.company}. All rights reserved.
      </span>
      <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-4 gap-y-1">
        {POLICY_LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} className="hover:text-foreground hover:underline">
            {l.short}
          </NavLink>
        ))}
      </nav>
    </footer>
  );
}
