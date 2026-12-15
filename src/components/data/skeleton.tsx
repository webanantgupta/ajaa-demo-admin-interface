import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/** A shimmering placeholder block shown while data loads. Decorative: screen readers skip it. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-md bg-surface-muted', className)}
      {...props}
    />
  );
}

/** Lines of text-shaped skeletons; the last one is shorter, like the end of a paragraph. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)} aria-hidden>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-3.5', i === lines - 1 ? 'w-3/5' : 'w-full')} />
      ))}
    </div>
  );
}

/** A card-shaped loading block for detail pages and panels. */
export function SkeletonCard({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn('flex flex-col gap-4 rounded-lg border bg-surface p-5 shadow-sm', className)}
    >
      <Skeleton className="h-5 w-40" />
      <SkeletonText lines={lines} />
    </div>
  );
}

/** Full-page loading placeholder: a heading, then a few cards. */
export function PageSkeleton({ cards = 2 }: { cards?: number }) {
  return (
    <div role="status" aria-label="Loading" className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className="flex flex-col gap-4 rounded-lg border bg-surface p-5 shadow-sm">
          <Skeleton className="h-5 w-40" />
          <SkeletonText lines={4} />
        </div>
      ))}
    </div>
  );
}
