import { cn } from '@/lib/utils';
import { Skeleton } from './skeleton';

export interface CapsuleItem {
  key: string;
  label: string;
  /** Leave the property out for plain tabs; undefined shows a dash while a count is unknown. */
  count?: number | undefined;
}

/**
 * Status capsules above a list: "All 33 · Active 30 · Suspended 3". The first item is always
 * All; pressing the pressed capsule again (or All) clears the filter. Counts come from the API.
 */
export function FilterCapsules({
  items,
  active,
  onSelect,
  label,
  loading,
  className,
}: {
  items: CapsuleItem[];
  active: string;
  onSelect: (key: string) => void;
  /** Accessible name of the group, e.g. "Filter employees by status". */
  label: string;
  loading?: boolean;
  className?: string;
}) {
  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading counts"
        className={cn('flex flex-wrap gap-2', className)}
      >
        {items.map((i) => (
          <Skeleton key={i.key} className="h-9 w-28 rounded-full" />
        ))}
      </div>
    );
  }
  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap gap-2 max-sm:-m-1 max-sm:min-w-0 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:p-1 max-sm:[scrollbar-width:none]', className)}>
      {items.map((item) => {
        const pressed = item.key === active;
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={pressed}
            onClick={() => onSelect(pressed || item.key === 'all' ? 'all' : item.key)}
            className={cn(
              'inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border bg-surface pl-4 text-sm font-semibold transition-colors',
              'count' in item ? 'pr-1.5' : 'pr-4',
              pressed
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-muted hover:border-primary/50 hover:text-foreground',
            )}
          >
            {item.label}
            {'count' in item && <span
              className={cn(
                'inline-grid h-6 min-w-6 place-items-center rounded-full border px-1.5 text-xs font-bold tabular-nums',
                pressed
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted',
              )}
            >
              {item.count ?? '–'}
            </span>}
          </button>
        );
      })}
    </div>
  );
}
