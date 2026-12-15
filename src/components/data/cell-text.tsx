import { cn } from '@/lib/utils';

/** Display limits for list cells, by what the text is. Full values stay in tooltips and CSV. */
export const CELL_LIMITS = {
  code: 24,
  name: 32,
  email: 32,
  label: 24,
  title: 48,
  text: 80,
} as const;
export type CellLimit = keyof typeof CELL_LIMITS;

/** Cuts `value` to `max` characters with an ellipsis. */
export function truncateText(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, Math.max(1, max - 1)).trimEnd()}…` : value;
}

/**
 * A list cell's text, cut to its preset's length. The full value is the tooltip and is read in
 * full by screen readers; empty values show a muted dash.
 */
export function CellText({
  value,
  limit = 'text',
  max,
  className,
}: {
  value: string | null | undefined;
  limit?: CellLimit;
  max?: number;
  className?: string;
}) {
  if (!value) return <span className="text-muted">—</span>;
  const shown = truncateText(value, max ?? CELL_LIMITS[limit]);
  if (shown === value) return <span className={className}>{value}</span>;
  return (
    <span className={cn(className)} title={value}>
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
