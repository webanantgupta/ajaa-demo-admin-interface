import { cn } from '@/lib/utils';

/** A 0–100 meter with its value as text, so it never relies on the bar alone. */
export function Meter({
  value,
  label = 'Progress',
  className,
}: {
  /** Null shows a dash: nothing to measure yet. */
  value: number | null;
  label?: string;
  className?: string;
}) {
  if (value === null) return <span className="text-xs text-muted">—</span>;
  const pct = Math.round(Math.min(100, Math.max(0, value)));
  return (
    <div className={cn('flex w-32 items-center gap-2', className)}>
      <div
        role="meter"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary/15"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-9 text-right text-xs text-muted tabular-nums">{pct}%</span>
    </div>
  );
}
