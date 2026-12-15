import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Pill tones, by meaning: green done/active · orange pending/on hold · purple in review ·
 * amber needs action · teal finished · red cancelled/blocked/overdue · grey inactive/closed ·
 * brand a neutral tag · blue informational.
 */
export type PillTone =
  'green' | 'orange' | 'purple' | 'amber' | 'teal' | 'red' | 'grey' | 'brand' | 'blue';

const TONES: Record<PillTone, string> = {
  green:
    'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  orange:
    'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30',
  purple:
    'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
  amber:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  teal: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30',
  red: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30',
  grey: 'bg-surface-muted text-muted border-border',
  brand: 'bg-primary/10 text-primary border-primary/25',
  blue: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
};

/** One status per row; `sub` is the smaller tag beside it. */
export function StatusPill({
  tone,
  sub,
  className,
  children,
}: {
  tone: PillTone;
  sub?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border font-semibold whitespace-nowrap',
        sub ? 'px-2 py-px text-[11px]' : 'px-2.5 py-0.5 text-xs',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
