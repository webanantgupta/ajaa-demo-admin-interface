import { ArrowDown, ArrowUp, Download, Filter, Inbox, Loader2, Search } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast-store';
import { Skeleton } from './skeleton';
import { TablePager } from './table-pager';

export interface Column<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Client-side sorting: the value to sort by. Server-paginated tables don't sort. */
  sortValue?: (row: T) => string | number | null;
  /** CSV value; columns without it are left out of the export. */
  csv?: (row: T) => string | number | null | undefined;
  className?: string;
  align?: 'left' | 'right';
  /** Only in the CSV export (e.g. an email already shown under the name). */
  exportOnly?: boolean;
}

export interface FilterOption {
  value: string;
  label: string;
  count?: number;
}

/** One group in the Filter menu: several values can be picked (OR within a group). */
export interface FilterGroup {
  id: string;
  title: string;
  options: FilterOption[];
  selected: string[];
  onChange: (values: string[]) => void;
}

/** Server pagination: the parent owns the page and the total. */
export interface ServerPaging {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

const PAGE_SIZES = [10, 25, 50, 100];

/** Spreadsheet formula injection guard: a leading = + - @ is made literal. */
function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Frozen first column for any sideways-scrolling table (DataTable uses it via `stickyFirstColumn`;
 * hand-built tables call it directly). Put `onScroll` on the `overflow-x-auto` wrapper and the
 * classes on the frozen cells; give the frozen cells' row the `group` class so hover tints match.
 * Sticky cells need an opaque background (the other columns scroll under them), and the shadow on
 * the frozen edge only appears once the table has been scrolled.
 */
export function useStickyColumn() {
  const [scrolled, setScrolled] = useState(false);
  const edge = cn(
    'after:pointer-events-none after:absolute after:inset-y-0 after:right-0 after:w-3 after:translate-x-full after:transition-opacity',
    'after:bg-gradient-to-r after:from-black/10 after:to-transparent dark:after:from-black/50',
    scrolled ? 'after:opacity-100' : 'after:opacity-0',
  );
  return {
    onScroll: (e: { currentTarget: HTMLElement }) => setScrolled(e.currentTarget.scrollLeft > 0),
    /** Body cell (white rows). `bg` overrides the background for tinted rows. */
    body: (opts: { edge?: boolean; bg?: string } = {}) =>
      cn('sticky z-10', opts.bg ?? 'bg-surface group-hover:bg-[color-mix(in_oklab,var(--surface-muted)_60%,var(--surface))]', opts.edge !== false && edge),
    /** Header cell. `bg` must match the header row (DataTable's is surface-muted). */
    head: (opts: { edge?: boolean; bg?: string } = {}) => cn('sticky z-20', opts.bg ?? 'bg-surface-muted', opts.edge !== false && edge),
  };
}

/**
 * The list card: toolbar (search · per page · Filter · Download), header row, rows with an
 * optional S.No and ⋮ menu, skeleton rows while loading, an empty state, and the pager.
 * Works client-side over `rows`, or server-side when `paging` is given. Client-side, re-key it
 * when the search or a filter changes (`key={…}`) so it returns to page 1.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading,
  search,
  filters = [],
  paging,
  initialPageSize = 10,
  entriesLabel,
  emptyMessage,
  showRowNumber = true,
  rowActions,
  exportFile,
  onExport,
  toolbarExtra,
  minWidth = 640,
  stickyFirstColumn = false,
  className,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  search?: { value: string; onChange: (value: string) => void; placeholder: string };
  filters?: FilterGroup[];
  paging?: ServerPaging;
  initialPageSize?: number;
  /** Plural noun for the pager and empty state: "employees". */
  entriesLabel: string;
  emptyMessage?: string;
  showRowNumber?: boolean;
  rowActions?: (row: T) => ReactNode;
  /** CSV file name without extension; enables the Download button. */
  exportFile?: string;
  /** Loads every matching row for the export (server lists). Defaults to `rows`. */
  onExport?: () => Promise<T[]>;
  toolbarExtra?: ReactNode;
  /** Table width (px) below which it scrolls sideways. */
  minWidth?: number;
  /**
   * Keep the S.No and first data column in place while the rest scrolls sideways (wide tables).
   * A shadow marks the frozen edge once the table is scrolled.
   */
  stickyFirstColumn?: boolean;
  className?: string;
}) {
  const [clientPage, setClientPage] = useState(1);
  const [clientSize, setClientSize] = useState(initialPageSize);
  const [sort, setSort] = useState<{ id: string; dir: 'asc' | 'desc' } | null>(null);
  const [exporting, setExporting] = useState(false);
  const sticky = useStickyColumn();
  // The frozen first column sits right after the S.No column: its offset is that column's real width.
  const noHeadRef = useRef<HTMLTableCellElement>(null);
  const [noWidth, setNoWidth] = useState(0);
  useLayoutEffect(() => {
    const th = noHeadRef.current;
    if (!stickyFirstColumn || !th) return;
    const measure = () => setNoWidth(th.getBoundingClientRect().width);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(th);
    return () => ro.disconnect();
  }, [stickyFirstColumn, showRowNumber]);

  const sorted = useMemo(() => {
    const col = sort && columns.find((c) => c.id === sort.id);
    if (!col?.sortValue || paging) return rows;
    const get = col.sortValue;
    const dir = sort!.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      if (x === y) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return (
        (typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y))) * dir
      );
    });
  }, [rows, columns, sort, paging]);

  const shownColumns = columns.filter((c) => !c.exportOnly);
  const pageSize = paging?.pageSize ?? clientSize;
  const total = paging?.total ?? sorted.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(paging?.page ?? clientPage, pageCount);
  const visible = paging ? sorted : sorted.slice((page - 1) * pageSize, page * pageSize);
  const firstIndex = (page - 1) * pageSize;
  const showSkeleton = loading && rows.length === 0;
  const colCount = shownColumns.length + (showRowNumber ? 1 : 0) + (rowActions ? 1 : 0);

  /*
   * Frozen columns: `position: sticky` cells need an opaque background (the rows scroll under
   * them), so each matches its row: header grey, body white, the hover tint mixed opaque. The first
   * data column sticks at the measured width of the S.No column beside it.
   */
  const stickyNo = (head: boolean) => (stickyFirstColumn ? cn(head ? sticky.head({ edge: false }) : sticky.body({ edge: false }), 'left-0') : undefined);
  // min-w: keeps names on one line instead of the frozen column being squeezed by the others.
  const stickyFirst = (head: boolean) => (stickyFirstColumn ? cn(head ? sticky.head() : sticky.body(), 'min-w-44') : undefined);
  const firstLeft = stickyFirstColumn ? { left: showRowNumber ? noWidth : 0 } : undefined;

  const setPage = (p: number) => (paging ? paging.onPageChange(p) : setClientPage(p));
  const setSize = (s: number) => {
    if (paging) paging.onPageSizeChange?.(s);
    else {
      setClientSize(s);
      setClientPage(1);
    }
  };

  async function download() {
    const exportable = columns.filter((c) => c.csv);
    setExporting(true);
    try {
      const data = onExport ? await onExport() : sorted;
      const lines = [
        exportable.map((c) => csvCell(c.header)).join(','),
        ...data.map((r) => exportable.map((c) => csvCell(c.csv!(r))).join(',')),
      ];
      const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${exportFile}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('The export could not be prepared. Try again.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className={cn('overflow-hidden rounded-xl border bg-surface shadow-sm', className)}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        {search && (
          <div className="relative min-w-48 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              type="search"
              aria-label={search.placeholder}
              placeholder={search.placeholder}
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              className="h-9 w-full rounded-md border bg-surface pr-3 pl-9 text-sm placeholder:text-muted focus:border-ring focus:ring-2 focus:ring-ring/25 focus:outline-none"
            />
          </div>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {toolbarExtra}
          <label className="flex items-center gap-1.5 text-sm text-muted">
            <Select
              aria-label="Rows per page"
              size="sm"
              className="w-20"
              value={String(pageSize)}
              onChange={(e) => setSize(Number(e.target.value))}
              disabled={paging && !paging.onPageSizeChange}
            >
              {[...new Set([...PAGE_SIZES, pageSize])].sort((a, b) => a - b).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            per page
          </label>
          {filters.length > 0 && <FilterMenu groups={filters} />}
          {exportFile && (
            <button
              type="button"
              onClick={() => void download()}
              disabled={exporting || total === 0}
              className="inline-flex h-9 items-center gap-2 rounded-md border bg-surface px-3 text-sm font-medium hover:bg-surface-muted disabled:opacity-50"
            >
              {exporting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Download className="size-4" aria-hidden />
              )}
              Download
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div
        className="@container relative overflow-x-auto"
        aria-busy={loading || undefined}
        onScroll={stickyFirstColumn ? sticky.onScroll : undefined}
      >
        <table className="w-full text-sm max-sm:[&_td]:px-3 max-sm:[&_th]:px-3" style={{ minWidth }}>
          <thead className="bg-surface-muted text-left text-xs font-semibold text-muted">
            <tr>
              {showRowNumber && <th ref={noHeadRef} className={cn('w-14 min-w-14 px-4 py-3 max-sm:hidden', stickyNo(true))}>S.No</th>}
              {shownColumns.map((c, ci) => {
                const active = sort?.id === c.id;
                const sortable = Boolean(c.sortValue) && !paging;
                return (
                  <th
                    key={c.id}
                    className={cn(
                      'px-4 py-3 whitespace-nowrap',
                      c.align === 'right' && 'text-right',
                      ci === 0 && stickyFirst(true),
                    )}
                    style={ci === 0 ? firstLeft : undefined}
                    aria-sort={
                      active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined
                    }
                  >
                    {sortable ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 hover:text-foreground"
                        onClick={() =>
                          setSort((s) =>
                            s?.id === c.id
                              ? { id: c.id, dir: s.dir === 'asc' ? 'desc' : 'asc' }
                              : { id: c.id, dir: 'asc' },
                          )
                        }
                      >
                        {c.header}
                        {active &&
                          (sort!.dir === 'asc' ? (
                            <ArrowUp className="size-3" aria-hidden />
                          ) : (
                            <ArrowDown className="size-3" aria-hidden />
                          ))}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
              {rowActions && (
                <th className="w-14 px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody
            className={cn('divide-y', loading && !showSkeleton && 'opacity-60 transition-opacity')}
          >
            {showSkeleton &&
              Array.from({ length: Math.min(pageSize, 8) }, (_, i) => (
                <tr key={`sk-${i}`} className="group">
                  {Array.from({ length: colCount }, (_, j) => (
                    <td
                      key={j}
                      className={cn(
                        'px-4 py-3.5',
                        showRowNumber && j === 0 && cn('max-sm:hidden', stickyNo(false)),
                        j === (showRowNumber ? 1 : 0) && stickyFirst(false),
                      )}
                      style={j === (showRowNumber ? 1 : 0) ? firstLeft : undefined}
                    >
                      <Skeleton
                        className={cn('h-4', j === (showRowNumber ? 1 : 0) ? 'w-40' : 'w-20')}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            {!showSkeleton &&
              visible.map((row, i) => (
                <tr key={rowKey(row)} className="group hover:bg-surface-muted/60">
                  {showRowNumber && (
                    <td className={cn('px-4 py-3 text-muted tabular-nums max-sm:hidden', stickyNo(false))}>{firstIndex + i + 1}</td>
                  )}
                  {shownColumns.map((c, ci) => (
                    <td
                      key={c.id}
                      className={cn(
                        'px-4 py-3 align-middle',
                        c.align === 'right' && 'text-right',
                        c.className,
                        ci === 0 && stickyFirst(false),
                      )}
                      style={ci === 0 ? firstLeft : undefined}
                    >
                      {c.cell(row)}
                    </td>
                  ))}
                  {rowActions && <td className="px-2 py-1.5 text-right">{rowActions(row)}</td>}
                </tr>
              ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={colCount} className="py-14 text-center max-sm:!px-0">
                  {/* Stays in view when the empty table is wider than the screen. */}
                  <div className="sticky left-0 w-[100cqw] px-4">
                  <Inbox className="mx-auto mb-2 size-8 text-muted/60" aria-hidden />
                  <p className="font-medium">{emptyMessage ?? `No ${entriesLabel} found`}</p>
                  {(search?.value || filters.some((f) => f.selected.length > 0)) && (
                    <p className="mt-1 text-sm text-muted">
                      Try a different search or clear the filters.
                    </p>
                  )}
                </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {loading && rows.length === 0 ? null : (
        <TablePager
          page={page}
          pageCount={pageCount}
          total={total}
          start={total === 0 ? 0 : firstIndex + 1}
          end={Math.min(firstIndex + pageSize, total)}
          onPageChange={setPage}
          unit={entriesLabel}
        />
      )}
    </div>
  );
}

/**
 * The toolbar's Filter popover: a searchable checkbox list per group, each value with its row
 * count on the right; 0-count values still show so the list stays stable.
 */
function FilterMenu({ groups }: { groups: FilterGroup[] }) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const selectedCount = groups.reduce((n, g) => n + g.selected.length, 0);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const needle = term.trim().toLowerCase();
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex h-9 items-center gap-2 rounded-md border bg-surface px-3 text-sm font-medium hover:bg-surface-muted',
          selectedCount > 0 && 'border-primary text-primary',
        )}
      >
        <Filter className="size-4" aria-hidden />
        Filter
        {selectedCount > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
            {selectedCount}
          </span>
        )}
      </button>
      {open && (
        <div
          id={id}
          role="dialog"
          aria-label="Filter"
          className="absolute top-[calc(100%+0.375rem)] right-0 z-40 w-72 max-w-[calc(100vw-2rem)] rounded-xl border bg-surface shadow-xl"
        >
          <div className="border-b p-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                autoFocus
                type="search"
                aria-label="Search filter options"
                placeholder="Filter…"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className="h-8 w-full rounded-md border bg-surface pr-2 pl-8 text-sm focus:border-ring focus:outline-none"
              />
            </div>
          </div>
          <div className="max-h-80 overflow-y-auto p-1.5">
            {groups.map((g) => {
              const options = g.options.filter(
                (o) => !needle || o.label.toLowerCase().includes(needle),
              );
              if (options.length === 0) return null;
              return (
                <fieldset key={g.id} className="mb-1">
                  <legend className="px-2 pt-2 pb-1 text-xs font-bold text-muted">{g.title}</legend>
                  {options.map((o) => {
                    const checked = g.selected.includes(o.value);
                    return (
                      <label
                        key={o.value}
                        className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-surface-muted"
                      >
                        <input
                          type="checkbox"
                          className="size-4 accent-[var(--color-primary)]"
                          checked={checked}
                          onChange={() =>
                            g.onChange(
                              checked
                                ? g.selected.filter((v) => v !== o.value)
                                : [...g.selected, o.value],
                            )
                          }
                        />
                        <span className="min-w-0 flex-1 truncate">{o.label}</span>
                        {o.count !== undefined && (
                          <span
                            className={cn(
                              'grid h-5.5 min-w-6 place-items-center rounded-full border px-1.5 text-xs font-bold tabular-nums',
                              checked
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-background text-muted',
                            )}
                          >
                            {o.count}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </fieldset>
              );
            })}
          </div>
          {selectedCount > 0 && (
            <div className="border-t p-1.5">
              <button
                type="button"
                className="w-full rounded-md py-1.5 text-sm font-semibold text-danger hover:bg-danger/10"
                onClick={() => groups.forEach((g) => g.onChange([]))}
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Counts how many rows have each value; values missing from `rows` count 0. */
export function countBy<T>(
  rows: T[],
  get: (row: T) => string | null | undefined,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    const k = get(r);
    if (k) out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}
