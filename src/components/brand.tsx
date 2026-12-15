import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { BRAND } from '@/lib/brand';
import { PublicFooter } from './site-footer';

/** The AJAA key and house, on its own dark tile. Decorative wherever the product name is also shown as text. */
export function BrandMark({ className }: { className?: string }) {
  return <img src={`${import.meta.env.BASE_URL}brand/ajaa-mark.png`} alt="" className={cn('size-8 shrink-0 rounded-lg', className)} />;
}

/** The full logo. For dark backgrounds only: part of the lettering is white. */
export function BrandLogo({ className }: { className?: string }) {
  return <img src={`${import.meta.env.BASE_URL}brand/ajaa-logo.webp`} alt={BRAND.name} width={450} height={292} className={cn('h-auto w-auto shrink-0', className)} />;
}

/**
 * Sign-in screens: a brand panel beside the form on wide screens, the logo above the form on
 * phones.
 */
export function AuthLayout({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <aside className="relative hidden overflow-hidden bg-sidebar text-sidebar-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-32 -right-32 size-96 rounded-full border-[3rem] border-accent/10"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-40 -left-24 size-[28rem] rounded-full border-[4rem] border-accent/[0.07]"
          />
          <BrandLogo className="relative w-72" />
          <div className="relative max-w-md">
            <h2 className="text-3xl leading-tight font-bold tracking-tight">
              Your website and your leads, <span className="text-accent">in one place.</span>
            </h2>
            <p className="mt-4 text-sidebar-muted">
              Update properties and pages, and follow every enquiry the website brings in.
            </p>
          </div>
          <p className="relative text-xs text-sidebar-muted">Authorised {BRAND.name} staff only</p>
        </aside>

        <main className="flex items-center justify-center px-4 py-10">
          <div className="flex w-full max-w-sm flex-col gap-4">
            {children}
            {footer}
          </div>
        </main>
      </div>
      <div className="px-4 pb-4 sm:px-6">
        <PublicFooter />
      </div>
    </div>
  );
}
