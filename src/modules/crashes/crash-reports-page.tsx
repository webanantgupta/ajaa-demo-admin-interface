import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Copy, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { CellText } from '@/components/data/cell-text';
import { DataTable, type Column } from '@/components/data/data-table';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { PageSkeleton } from '@/components/data/skeleton';
import { StatusPill, type PillTone } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useListParams } from '@/lib/list-params';
import type { Paginated, PersonRef } from '@/lib/types';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';

interface Group {
  id: string;
  source: 'admin' | 'website' | 'api' | 'worker';
  title: string;
  status: 'open' | 'resolved';
  count: number;
  usersAffected: number;
  firstSeenAt: string;
  lastSeenAt: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
  regressedAt: string | null;
}
interface CrashEvent {
  id: string;
  name: string | null;
  message: string;
  stack: string | null;
  componentStack: string | null;
  url: string | null;
  method: string | null;
  statusCode: number | null;
  requestId: string | null;
  userAgent: string | null;
  release: string | null;
  context: Record<string, unknown> | null;
  occurredAt: string;
  user: PersonRef | null;
}
interface Detail extends Group {
  resolvedBy: PersonRef | null;
  events: CrashEvent[];
}

export const SOURCE: Record<Group['source'], { label: string; tone: PillTone }> = {
  admin: { label: 'Admin screen', tone: 'purple' },
  website: { label: 'Website', tone: 'blue' },
  api: { label: 'API', tone: 'orange' },
  worker: { label: 'Background job', tone: 'teal' },
};

type BulkBody = { ids: string[] } | { all: true; filter: { status?: string; source?: string; q?: string } };

/** Every unexpected error, grouped; super admins are emailed a link to each new one. */
export function CrashReportsPage() {
  const lp = useListParams(25);
  const qc = useQueryClient();
  const me = useSessionStore((s) => s.me);
  const canDelete = hasPermission(me, 'crashes.delete');
  const status = lp.params.get('status') ?? 'open';
  const source = lp.list('source');
  const q = { status: status === 'all' ? undefined : status, source: source[0], q: lp.q || undefined, page: lp.page, pageSize: lp.pageSize };
  const list = useQuery({ queryKey: ['crashes', q], queryFn: () => api<Paginated<Group> & { counts: Record<string, number> }>('/crash-reports', { query: q }), placeholderData: keepPreviousData, refetchInterval: 60_000 });

  // Selection: rows ticked on this page, or "every report matching the filters" (all pages).
  const [picked, setPicked] = useState<string[]>([]);
  const [allMatching, setAllMatching] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  // Clear all ignores the filters, so it needs the unfiltered total.
  const everything = useQuery({ queryKey: ['crashes', 'total'], queryFn: () => api<Paginated<Group>>('/crash-reports', { query: { pageSize: 1 }, background: true }), enabled: canDelete, refetchInterval: 60_000 });
  const everyCount = everything.data?.total ?? 0;
  const scope = JSON.stringify([q.status, q.source, q.q, q.page, q.pageSize]);
  useEffect(() => {
    setPicked([]);
    setAllMatching(false);
  }, [scope]);
  const rows = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pageIds = rows.map((g) => g.id);
  const pageAllPicked = pageIds.length > 0 && pageIds.every((id) => picked.includes(id));
  const count = allMatching ? total : picked.length;
  const body = (): BulkBody => (allMatching ? { all: true, filter: { status: q.status, source: q.source, q: q.q } } : { ids: picked });
  const done = () => {
    setPicked([]);
    setAllMatching(false);
    setConfirmDelete(false);
    setConfirmClear(false);
    void qc.invalidateQueries({ queryKey: ['crashes'] });
    void qc.invalidateQueries({ queryKey: ['crash'] });
    // Deleted reports take their bell notifications with them.
    void qc.invalidateQueries({ queryKey: ['notifications'] });
  };
  const bulkStatus = useMutation({
    mutationFn: (to: 'open' | 'resolved') => api<{ updated: number }>('/crash-reports/bulk/status', { method: 'POST', body: { ...body(), status: to } }),
    onSuccess: (r, to) => {
      toast.success(`${r.updated} crash report${r.updated === 1 ? '' : 's'} ${to === 'resolved' ? 'marked resolved' : 'reopened'}.`);
      done();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const bulkDelete = useMutation({
    mutationFn: (target: BulkBody) => api<{ deleted: number }>('/crash-reports/bulk/delete', { method: 'POST', body: target }),
    onSuccess: (r) => {
      toast.success(`${r.deleted} crash report${r.deleted === 1 ? '' : 's'} deleted.`);
      done();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const busy = bulkStatus.isPending || bulkDelete.isPending;
  const toggle = (id: string) => {
    setAllMatching(false);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const columns: Column<Group>[] = [
    {
      id: 'title',
      header: 'Error',
      cell: (g) => (
        <div className="flex min-w-0 items-start gap-2.5">
          <input
            type="checkbox"
            className="mt-1 size-4 shrink-0 accent-primary"
            aria-label={`Select “${g.title.slice(0, 80)}”`}
            checked={allMatching || picked.includes(g.id)}
            onChange={() => toggle(g.id)}
          />
          <div className="flex min-w-0 flex-col">
            <Link to={`/crash-reports/${g.id}`} className="font-semibold text-primary hover:underline">
              <CellText value={g.title} limit="text" />
            </Link>
            {g.regressedAt && g.status === 'open' && <span className="text-xs font-semibold text-danger">Came back after it was resolved</span>}
          </div>
        </div>
      ),
    },
    { id: 'source', header: 'Where', cell: (g) => <StatusPill tone={SOURCE[g.source].tone} sub>{SOURCE[g.source].label}</StatusPill> },
    { id: 'count', header: 'Times', align: 'right', cell: (g) => <span className="font-semibold tabular-nums">{g.count}</span> },
    { id: 'users', header: 'People', align: 'right', cell: (g) => <span className="tabular-nums">{g.usersAffected}</span> },
    { id: 'last', header: 'Last seen', cell: (g) => <span className="text-sm whitespace-nowrap">{formatDateTime(g.lastSeenAt)}</span> },
    { id: 'status', header: 'Status', cell: (g) => <StatusPill tone={g.status === 'open' ? 'red' : 'green'}>{g.status === 'open' ? 'Open' : 'Resolved'}</StatusPill> },
  ];
  const c = list.data?.counts;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Crash reports"
        description="Errors from admin screens, the website, the API and background jobs, with everything needed to fix them. Repeats are grouped."
        actions={
          canDelete && (
            <Button variant="outline" className="text-danger" disabled={busy || !everyCount} onClick={() => setConfirmClear(true)}>
              <Trash2 className="size-4" aria-hidden /> Clear all
            </Button>
          )
        }
      />
      <FilterCapsules
        label="Filter crash reports"
        loading={!c}
        active={status}
        onSelect={(k) => lp.update({ status: k })}
        items={[
          { key: 'open', label: 'Open', count: c?.open },
          { key: 'resolved', label: 'Resolved', count: c?.resolved },
          { key: 'all', label: 'All', count: c?.all },
        ]}
      />
      <div role="toolbar" aria-label="Bulk actions" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-surface px-3 py-2 text-sm">
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            disabled={!rows.length}
            checked={allMatching || pageAllPicked}
            onChange={() => {
              setAllMatching(false);
              setPicked(pageAllPicked ? [] : pageIds);
            }}
          />
          Select page
        </label>
        <span className="text-muted" aria-live="polite">
          {count ? `${count} selected${allMatching ? ' (every report matching the filters)' : ''}` : 'Tick reports to act on several at once.'}
        </span>
        {!allMatching && pageAllPicked && total > rows.length && (
          <button type="button" className="font-medium text-primary hover:underline" onClick={() => setAllMatching(true)}>
            Select all {total} matching
          </button>
        )}
        {count > 0 && (
          <div className="ml-auto flex flex-wrap gap-2">
            <Button size="sm" disabled={busy} onClick={() => bulkStatus.mutate('resolved')}>
              {bulkStatus.isPending && bulkStatus.variables === 'resolved' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />} Mark resolved
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => bulkStatus.mutate('open')}>
              <RotateCcw className="size-4" aria-hidden /> Reopen
            </Button>
            {canDelete && (
              <Button size="sm" variant="outline" className="text-danger" disabled={busy} onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" aria-hidden /> Delete
              </Button>
            )}
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setPicked([]); setAllMatching(false); }}>
              Clear
            </Button>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${count} crash report${count === 1 ? '' : 's'}?`}
        confirmLabel="Delete"
        danger
        pending={bulkDelete.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => bulkDelete.mutate(body())}
      >
        Each report and every occurrence in it is removed for good{allMatching ? ', across all pages matching the current filters' : ''}. If the error happens again it is reported as new.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmClear}
        title={`Clear all ${everyCount} crash report${everyCount === 1 ? '' : 's'}?`}
        confirmLabel="Clear all"
        danger
        pending={bulkDelete.isPending}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => bulkDelete.mutate({ all: true, filter: {} })}
      >
        Every report, open and resolved, is removed for good with all its occurrences, whatever filters are set. This cannot be undone.
      </ConfirmDialog>
      <DataTable
        stickyFirstColumn
        rows={rows}
        columns={columns}
        rowKey={(g) => g.id}
        loading={list.isFetching}
        entriesLabel="crash reports"
        emptyMessage={status === 'open' ? 'No open crashes. 🎉' : 'Nothing here.'}
        search={{ value: lp.search, onChange: lp.setSearch, placeholder: 'Search error text' }}
        filters={[
          {
            id: 'source',
            title: 'Where',
            options: (Object.keys(SOURCE) as Group['source'][]).map((s) => ({ value: s, label: SOURCE[s].label })),
            selected: source,
            onChange: (v) => lp.update({ source: v.slice(-1) }),
          },
        ]}
        paging={{ page: lp.page, pageSize: lp.pageSize, total, onPageChange: (page) => lp.update({ page }), onPageSizeChange: (size) => lp.update({ size }) }}
      />
    </div>
  );
}

function Pre({ label, text }: { label: string; text: string | null }) {
  if (!text) return null;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted uppercase">{label}</span>
        <button type="button" className="inline-flex items-center gap-1 text-xs text-primary hover:underline" onClick={() => void navigator.clipboard.writeText(text).then(() => toast.success('Copied.'))}>
          <Copy className="size-3" aria-hidden /> Copy
        </button>
      </div>
      <pre className="max-h-80 overflow-auto rounded-lg border bg-surface-muted p-3 text-xs leading-relaxed whitespace-pre-wrap">{text}</pre>
    </div>
  );
}

export function CrashDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const [shown, setShown] = useState(0);
  const d = useQuery({ queryKey: ['crash', id], queryFn: () => api<Detail>(`/crash-reports/${id}`) });
  const act = useMutation({
    mutationFn: (to: 'resolve' | 'reopen') => api<Detail>(`/crash-reports/${id}/${to}`, { method: 'POST', body: to === 'resolve' ? { note } : undefined }),
    onSuccess: (u) => {
      qc.setQueryData(['crash', id], u);
      void qc.invalidateQueries({ queryKey: ['crashes'] });
      toast.success(u.status === 'resolved' ? 'Marked resolved. You will be emailed if it happens again.' : 'Reopened.');
      setNote('');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (d.isPending) return <PageSkeleton cards={2} />;
  if (d.isError) return <p className="py-16 text-center text-sm text-danger">{errorMessage(d.error)}</p>;
  const g = d.data;
  const e = g.events[shown];
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={g.title}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusPill tone={SOURCE[g.source].tone} sub>{SOURCE[g.source].label}</StatusPill>
            <StatusPill tone={g.status === 'open' ? 'red' : 'green'}>{g.status === 'open' ? 'Open' : 'Resolved'}</StatusPill>
            {g.count} time{g.count === 1 ? '' : 's'} · {g.usersAffected} people · first {formatDateTime(g.firstSeenAt)} · last {formatDateTime(g.lastSeenAt)}
          </span>
        }
        onBack={() => void navigate('/crash-reports')}
        backLabel="All crash reports"
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle>Occurrence {shown + 1} of the last {g.events.length}</CardTitle>
            <div className="flex gap-1">
              <Button size="sm" variant="outline" disabled={shown === 0} onClick={() => setShown(shown - 1)}>Newer</Button>
              <Button size="sm" variant="outline" disabled={shown >= g.events.length - 1} onClick={() => setShown(shown + 1)}>Older</Button>
            </div>
          </CardHeader>
          {e && (
            <CardContent className="flex flex-col gap-4">
              <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[9rem_1fr]">
                <dt className="text-muted">When</dt><dd>{formatDateTime(e.occurredAt)}</dd>
                <dt className="text-muted">Error</dt><dd className="break-words">{e.name ? `${e.name}: ` : ''}{e.message}</dd>
                {e.url && (<><dt className="text-muted">Page / route</dt><dd className="break-all">{e.method ? `${e.method} ` : ''}{e.url}{e.statusCode ? ` → ${e.statusCode}` : ''}</dd></>)}
                <dt className="text-muted">User</dt><dd>{e.user ? `${e.user.fullName} (${e.user.email})` : 'Not signed in / visitor'}</dd>
                {e.requestId && (<><dt className="text-muted">Request ID</dt><dd className="font-mono text-xs">{e.requestId}</dd></>)}
                {e.release && (<><dt className="text-muted">Build</dt><dd className="font-mono text-xs">{e.release}</dd></>)}
                {e.userAgent && (<><dt className="text-muted">Browser</dt><dd className="text-xs break-words text-muted">{e.userAgent}</dd></>)}
              </dl>
              <Pre label="Stack trace" text={e.stack} />
              <Pre label="Screen components" text={e.componentStack} />
              <Pre label="Context" text={e.context ? JSON.stringify(e.context, null, 2) : null} />
            </CardContent>
          )}
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Resolution</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {g.status === 'resolved' ? (
              <>
                <p className="flex items-center gap-2 text-success"><CheckCircle2 className="size-4" aria-hidden /> Resolved {formatDateTime(g.resolvedAt)}{g.resolvedBy ? ` by ${g.resolvedBy.fullName}` : ''}</p>
                {g.resolutionNote && <p className="rounded-lg bg-surface-muted p-3 whitespace-pre-wrap">{g.resolutionNote}</p>}
                <p className="text-xs text-muted">If it happens again it reopens by itself and super admins are emailed.</p>
                <Button variant="outline" onClick={() => act.mutate('reopen')} disabled={act.isPending}>
                  <RotateCcw className="size-4" aria-hidden /> Reopen
                </Button>
              </>
            ) : (
              <>
                {g.regressedAt && <p className="font-semibold text-danger">This came back on {formatDateTime(g.regressedAt)} after being resolved.</p>}
                <Field label="What fixed it (optional)">
                  <Textarea value={note} maxLength={1000} rows={3} onChange={(ev) => setNote(ev.target.value)} placeholder="e.g. Released fix in build 2026-11-27" />
                </Field>
                <Button onClick={() => act.mutate('resolve')} disabled={act.isPending}>
                  {act.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />} Mark resolved
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
