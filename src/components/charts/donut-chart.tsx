import { useState } from 'react';
import { Legend, type SeriesDef } from './legend';
import { formatCount } from './scale';

const SIZE = 168;
const OUTER = SIZE / 2;
const INNER = OUTER - 22;

/**
 * Part-to-whole for a handful of categories, with the total in the centre. Segments are
 * separated by a 2px surface gap; the legend lists every category with its count and share,
 * so a segment is never identified by colour alone.
 */
export function DonutChart<K extends string>({
  segments,
  values,
  label,
  totalLabel,
}: {
  segments: SeriesDef<K>[];
  values: Record<K, number>;
  label: string;
  totalLabel: string;
}) {
  const [hover, setHover] = useState<K | null>(null);
  const total = segments.reduce((sum, s) => sum + values[s.key], 0);
  const share = (v: number) => (total ? `${Math.round((v / total) * 100)}%` : '0%');

  const shown = segments.filter((s) => values[s.key] > 0);
  // Each arc starts where the ones before it end, from twelve o'clock.
  const toAngle = (count: number) => -Math.PI / 2 + (count / total) * Math.PI * 2;
  const arcs = shown.map((s, i) => {
    const before = shown.slice(0, i).reduce((n, p) => n + values[p.key], 0);
    return { ...s, d: arcPath(toAngle(before), toAngle(before + values[s.key])) };
  });
  const focused = hover ? segments.find((s) => s.key === hover) : undefined;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={`${label}: ${segments.map((s) => `${s.label} ${values[s.key]}`).join(', ')}`}
        className="shrink-0"
        onMouseLeave={() => setHover(null)}
      >
        {arcs.length === 0 && (
          <circle
            cx={OUTER}
            cy={OUTER}
            r={(OUTER + INNER) / 2}
            fill="none"
            stroke="var(--color-surface-muted)"
            strokeWidth={OUTER - INNER}
          />
        )}
        {arcs.map((a) => (
          <path
            key={a.key}
            d={a.d}
            fill={a.color}
            stroke="var(--color-surface)"
            strokeWidth={arcs.length > 1 ? 2 : 0}
            opacity={hover === null || hover === a.key ? 1 : 0.45}
            onMouseEnter={() => setHover(a.key)}
          />
        ))}
        <text
          x={OUTER}
          y={OUTER - 4}
          textAnchor="middle"
          className="fill-foreground text-2xl font-semibold tabular-nums"
        >
          {formatCount(focused ? values[focused.key] : total)}
        </text>
        <text x={OUTER} y={OUTER + 16} textAnchor="middle" className="fill-muted text-[11px]">
          {focused ? focused.label : totalLabel}
        </text>
      </svg>
      <Legend
        className="flex-col"
        items={segments.map((s) => ({
          ...s,
          value: values[s.key],
          detail: share(values[s.key]),
        }))}
      />
    </div>
  );
}

function point(radius: number, angle: number): string {
  return `${OUTER + radius * Math.cos(angle)},${OUTER + radius * Math.sin(angle)}`;
}

/** Ring segment between two angles. A full circle is drawn as two halves. */
function arcPath(from: number, to: number): string {
  if (to - from >= Math.PI * 2 - 1e-6) {
    const mid = from + Math.PI;
    return `${arcPath(from, mid)} ${arcPath(mid, to)}`;
  }
  const large = to - from > Math.PI ? 1 : 0;
  return [
    `M${point(OUTER, from)}`,
    `A${OUTER},${OUTER} 0 ${large} 1 ${point(OUTER, to)}`,
    `L${point(INNER, to)}`,
    `A${INNER},${INNER} 0 ${large} 0 ${point(INNER, from)}`,
    'Z',
  ].join(' ');
}
