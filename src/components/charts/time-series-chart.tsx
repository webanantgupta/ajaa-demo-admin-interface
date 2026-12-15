import { useState } from 'react';
import { Legend, Swatch, type SeriesDef } from './legend';
import { formatBucket, formatCount, labelIndices, niceTicks } from './scale';
import { useWidth } from './use-width';

export interface TimeBucket<K extends string> {
  start: string;
  values: Record<K, number>;
}

const MARGIN = { top: 8, right: 8, bottom: 22, left: 32 };
const MAX_BAR = 24;
/** Surface gap between adjacent bars in a group. */
const BAR_GAP = 2;

/**
 * Counts over time on one y-axis. `columns` draws grouped columns (comparing series per
 * bucket); `lines` draws one 2px line per series with an end marker. Hovering a bucket shows a
 * tooltip with every series; the card's table view carries the same numbers for keyboard and
 * screen-reader users.
 */
export function TimeSeriesChart<K extends string>({
  buckets,
  series,
  bucket,
  variant,
  label,
  height = 200,
}: {
  buckets: TimeBucket<K>[];
  series: SeriesDef<K>[];
  bucket: 'day' | 'week';
  variant: 'columns' | 'lines';
  /** Accessible name, e.g. "Projects started and delivered per day". */
  label: string;
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const plotW = width - MARGIN.left - MARGIN.right;
  const plotH = height - MARGIN.top - MARGIN.bottom;
  const max = Math.max(0, ...buckets.flatMap((b) => series.map((s) => b.values[s.key])));
  const ticks = niceTicks(max);
  const top = ticks.at(-1)!;
  const y = (v: number) => MARGIN.top + plotH - (v / top) * plotH;
  const groupW = plotW / Math.max(1, buckets.length);
  const groupX = (i: number) => MARGIN.left + i * groupW;
  const barW = Math.max(
    1,
    Math.min(MAX_BAR, (groupW - 4 - BAR_GAP * (series.length - 1)) / series.length),
  );
  const clusterW = barW * series.length + BAR_GAP * (series.length - 1);

  const hovered = hover === null ? null : buckets[hover];

  return (
    <div className="flex flex-col gap-3">
      {series.length > 1 && (
        <Legend items={series} shape={variant === 'lines' ? 'line' : 'square'} />
      )}
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        <svg width={width} height={height} role="img" aria-label={label} className="block">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={y(t)}
                y2={y(t)}
                stroke="var(--color-border)"
                strokeWidth={1}
              />
              <text
                x={MARGIN.left - 6}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-muted text-[11px] tabular-nums"
              >
                {formatCount(t)}
              </text>
            </g>
          ))}
          {labelIndices(buckets.length).map((i) => (
            <text
              key={i}
              x={groupX(i) + groupW / 2}
              y={height - 6}
              textAnchor="middle"
              className="fill-muted text-[11px]"
            >
              {formatBucket(buckets[i]!.start, bucket)}
            </text>
          ))}

          {hover !== null && variant === 'lines' && (
            <line
              x1={groupX(hover) + groupW / 2}
              x2={groupX(hover) + groupW / 2}
              y1={MARGIN.top}
              y2={MARGIN.top + plotH}
              stroke="var(--color-muted)"
              strokeWidth={1}
            />
          )}

          {variant === 'columns'
            ? buckets.map((b, i) =>
                series.map((s, j) => {
                  const x = groupX(i) + (groupW - clusterW) / 2 + j * (barW + BAR_GAP);
                  return (
                    <path
                      key={`${b.start}-${s.key}`}
                      d={columnPath(x, y(b.values[s.key]), barW, y(0) - y(b.values[s.key]))}
                      fill={s.color}
                      opacity={hover === null || hover === i ? 1 : 0.45}
                    />
                  );
                }),
              )
            : series.map((s) => (
                <LineSeries
                  key={s.key}
                  color={s.color}
                  points={buckets.map((b, i) => [groupX(i) + groupW / 2, y(b.values[s.key])])}
                  highlight={hover}
                />
              ))}

          {/* Hit targets: the whole bucket column, larger than any mark. */}
          {buckets.map((b, i) => (
            <rect
              key={b.start}
              x={groupX(i)}
              y={MARGIN.top}
              width={groupW}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          ))}
        </svg>

        {hovered && hover !== null && (
          <div
            aria-hidden
            className="pointer-events-none absolute top-0 z-10 min-w-36 rounded-md border bg-surface px-3 py-2 text-xs shadow-md"
            style={tooltipPosition(groupX(hover) + groupW / 2, width)}
          >
            <div className="mb-1 font-medium">{formatBucket(hovered.start, bucket, true)}</div>
            {series.map((s) => (
              <div key={s.key} className="flex items-center gap-2">
                <Swatch color={s.color} shape={variant === 'lines' ? 'line' : 'square'} />
                <span className="text-muted">{s.label}</span>
                <span className="ml-auto font-medium tabular-nums">
                  {formatCount(hovered.values[s.key])}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function LineSeries({
  color,
  points,
  highlight,
}: {
  color: string;
  points: [number, number][];
  highlight: number | null;
}) {
  if (points.length === 0) return null;
  const d = points.map(([x, py], i) => `${i ? 'L' : 'M'}${x},${py}`).join(' ');
  const marker = highlight ?? points.length - 1;
  const [mx, my] = points[marker]!;
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={mx} cy={my} r={4} fill={color} stroke="var(--color-surface)" strokeWidth={2} />
    </g>
  );
}

/** Column with a 4px rounded data end and a square base. Nothing is drawn for zero. */
function columnPath(x: number, top: number, w: number, h: number): string {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  const base = top + h;
  return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${base} Z`;
}

/** Keeps the tooltip inside the chart: right of the cursor, or left of it near the edge. */
function tooltipPosition(x: number, width: number) {
  return x > width * 0.6 ? { right: width - x + 12 } : { left: x + 12 };
}
