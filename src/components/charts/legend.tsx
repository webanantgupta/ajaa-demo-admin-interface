import { cn } from '@/lib/utils';
import { formatCount } from './scale';

export interface SeriesDef<K extends string = string> {
  key: K;
  label: string;
  /** A chart token, e.g. `var(--chart-1)`. Marks only; text always uses text colours. */
  color: string;
}

export function Swatch({ color, shape = 'square' }: { color: string; shape?: 'square' | 'line' }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block shrink-0',
        shape === 'line' ? 'h-0.5 w-3' : 'size-2.5 rounded-sm',
      )}
      style={{ background: color }}
    />
  );
}

/** Always shown for two or more series, so identity never relies on colour alone. */
export function Legend({
  items,
  shape,
  className,
}: {
  items: (SeriesDef & { value?: number; detail?: string })[];
  shape?: 'square' | 'line';
  className?: string;
}) {
  return (
    <ul className={cn('flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted', className)}>
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-1.5">
          <Swatch color={item.color} shape={shape} />
          <span>{item.label}</span>
          {item.value !== undefined && (
            <span className="font-medium text-foreground tabular-nums">
              {formatCount(item.value)}
            </span>
          )}
          {item.detail && <span>{item.detail}</span>}
        </li>
      ))}
    </ul>
  );
}
