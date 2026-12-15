import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Page numbers with gaps: 1 … 4 5 6 … 12. */
function pageList(page: number, pageCount: number): (number | 'gap')[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages = new Set([1, pageCount, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  const out: (number | 'gap')[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1]! > 1) out.push('gap');
    out.push(p);
  });
  return out;
}

/**
 * "‹ 1 2 3 ›   Showing 1–10 of 19 employees". 1-based. Renders nothing for an empty list, so
 * the table's empty state stands alone.
 */
export function TablePager({
  page,
  pageCount,
  total,
  start,
  end,
  onPageChange,
  unit,
}: {
  page: number;
  pageCount: number;
  total: number;
  start: number;
  end: number;
  onPageChange: (page: number) => void;
  unit: string;
}) {
  if (total === 0) return null;
  const btn =
    'grid size-8 place-items-center rounded-md text-sm tabular-nums transition-colors disabled:text-border disabled:pointer-events-none';
  return (
    <div className="flex flex-col-reverse items-center justify-between gap-3 border-t px-4 py-3 sm:flex-row">
      <nav aria-label="Pagination">
        <ul className="flex items-center gap-1">
          <li>
            <button
              type="button"
              className={cn(btn, 'text-muted hover:bg-surface-muted')}
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
          </li>
          {pageList(page, pageCount).map((p, i) =>
            p === 'gap' ? (
              <li key={`gap-${i}`} aria-hidden className="px-1 text-muted">
                …
              </li>
            ) : (
              <li key={p}>
                <button
                  type="button"
                  aria-current={p === page ? 'page' : undefined}
                  aria-label={`Page ${p}`}
                  onClick={() => onPageChange(p)}
                  className={cn(
                    btn,
                    p === page
                      ? 'border border-primary font-semibold text-primary'
                      : 'text-muted hover:bg-surface-muted',
                  )}
                >
                  {p}
                </button>
              </li>
            ),
          )}
          <li>
            <button
              type="button"
              className={cn(btn, 'text-muted hover:bg-surface-muted')}
              aria-label="Next page"
              disabled={page >= pageCount}
              onClick={() => onPageChange(page + 1)}
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </li>
        </ul>
      </nav>
      <p className="text-sm text-muted" aria-live="polite">
        Showing{' '}
        <span className="font-semibold text-foreground tabular-nums">
          {start}–{end}
        </span>{' '}
        of <span className="font-semibold text-foreground tabular-nums">{total}</span> {unit}
      </p>
    </div>
  );
}
