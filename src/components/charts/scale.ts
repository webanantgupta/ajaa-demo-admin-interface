/** Clean y-axis ticks from 0 for whole-number counts: 0 / 5 / 10, never 0 / 3.3 / 6.7. */
export function niceTicks(max: number, target = 4): number[] {
  if (max <= 0) return [0, 1];
  const rough = max / target;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(
    1,
    [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= rough)!,
  );
  const ticks: number[] = [];
  for (let t = 0; t < max + step; t += step) ticks.push(t);
  return ticks;
}

const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat();

/** 1,284 / 12.9K: compact only from 10,000 up, so small counts stay exact. */
export function formatCount(value: number): string {
  return Math.abs(value) >= 10_000 ? compact.format(value) : whole.format(value);
}

// Bucket starts are UTC midnights; format them in UTC so the label is the bucket's own day.
const dayLabel = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

export function formatBucket(iso: string, bucket: 'day' | 'week', long = false): string {
  const label = dayLabel.format(new Date(iso));
  return bucket === 'week' && long ? `Week of ${label}` : label;
}

/** Indices of at most `max` evenly spaced x-axis labels, always including the first. */
export function labelIndices(count: number, max = 6): number[] {
  const step = Math.max(1, Math.ceil(count / max));
  const out: number[] = [];
  for (let i = 0; i < count; i += step) out.push(i);
  return out;
}
