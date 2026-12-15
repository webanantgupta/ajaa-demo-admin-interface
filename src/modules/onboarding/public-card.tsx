import { BRAND } from '@/lib/brand';
import type { ReactNode } from 'react';
import { AuthLayout, BrandMark } from '@/components/brand';

/** The sign-in card frame (brand band on top), shared by the public onboarding pages. */
export function PublicCard({ children }: { children: ReactNode }) {
  return (
    <AuthLayout footer={<p className="text-center text-xs text-muted">Nobody from {BRAND.name} will ever ask you for your code.</p>}>
      <div className="overflow-hidden rounded-xl border bg-surface shadow-lg">
        <div className="flex items-center gap-3 bg-primary px-5 py-3.5 text-primary-foreground">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm">
            <BrandMark className="size-7" />
          </span>
          <div className="leading-tight">
            <div className="text-base font-bold tracking-tight">{BRAND.name}</div>
            <div className="text-xs opacity-80">Admin</div>
          </div>
        </div>
        <div className="px-5 py-6 sm:px-7">{children}</div>
      </div>
    </AuthLayout>
  );
}

/** Reads `#token=…` from the URL fragment (never sent to the server or in Referer headers). */
export function fragmentToken(): string {
  const m = /(?:^|[#&])token=([A-Za-z0-9_-]{43})(?:&|$)/.exec(window.location.hash);
  return m?.[1] ?? '';
}
