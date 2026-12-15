import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, RefreshCw } from 'lucide-react';
import { DataTable, type Column } from '@/components/data/data-table';
import { StatusPill, type PillTone } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useListParams } from '@/lib/list-params';
import type { Deploy, Paginated } from '@/lib/types';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';
import { BUILD_STATUS_KEY } from './build-status';

const STATUS: Record<Deploy['status'], { label: string; tone: PillTone }> = {
  queued: { label: 'Waiting', tone: 'blue' },
  triggered: { label: 'Started', tone: 'orange' },
  building: { label: 'Building', tone: 'orange' },
  succeeded: { label: 'Live', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
  skipped: { label: 'Not sent', tone: 'grey' },
};

/** Website rebuilds: publishing queues one; the website's deploy script reports how it went. */
export function PublishingPage() {
  const me = useSessionStore((s) => s.me);
  const qc = useQueryClient();
  const lp = useListParams(25);
  const deploys = useQuery({
    queryKey: ['deploys', lp.page, lp.pageSize],
    queryFn: () => api<Paginated<Deploy> & { hookConfigured: boolean }>('/publishing/deploys', { query: { page: lp.page, pageSize: lp.pageSize }, background: true }),
    placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.items.some((d) => d.status === 'queued' || d.status === 'triggered' || d.status === 'building') ? 5_000 : 15_000),
  });
  const rebuild = useMutation({
    mutationFn: () => api('/publishing/rebuild', { method: 'POST' }),
    onSuccess: () => {
      toast.success('Rebuild queued.');
      void qc.invalidateQueries({ queryKey: ['deploys'] });
      void qc.invalidateQueries({ queryKey: BUILD_STATUS_KEY });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const columns: Column<Deploy>[] = [
    { id: 'n', header: 'Build', cell: (d) => <span className="font-semibold">#{d.number}</span> },
    { id: 'status', header: 'Status', cell: (d) => <StatusPill tone={STATUS[d.status].tone}>{STATUS[d.status].label}{d.status === 'building' && d.progress !== null ? ` ${d.progress}%` : ''}</StatusPill> },
    {
      id: 'changes',
      header: 'Changes',
      cell: (d) => (
        <div className="text-sm">
          <p>{d.reason}</p>
          {d.changes.length > 0 && (
            <p className="text-xs text-muted">
              {d.changes.slice(0, 3).map((c) => `${c.action} “${c.title}”`).join(', ')}
              {d.changes.length > 3 ? ` and ${d.changes.length - 3} more` : ''}
            </p>
          )}
          {d.detail && <p className="text-xs text-muted">{d.detail}</p>}
        </div>
      ),
    },
    { id: 'when', header: 'Requested', cell: (d) => <span className="text-sm whitespace-nowrap">{formatDateTime(d.requestedAt)}{d.triggeredBy ? ` · ${d.triggeredBy.fullName}` : ''}</span> },
    { id: 'done', header: 'Finished', cell: (d) => <span className="text-sm whitespace-nowrap">{d.finishedAt ? formatDateTime(d.finishedAt) : '—'}</span> },
  ];
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Publishing"
        description="Each publish rebuilds the website (changes within a minute are combined). A failed build never replaces the live site."
        actions={
          hasPermission(me, 'content.publish') && (
            <Button variant="outline" onClick={() => rebuild.mutate()} disabled={rebuild.isPending}>
              {rebuild.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />} Rebuild website now
            </Button>
          )
        }
      />
      {deploys.data && !deploys.data.hookConfigured && (
        <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm">
          The website deploy hook is not configured on the API (WEBSITE_DEPLOY_HOOK_URL), so published changes are saved but the website is not rebuilt automatically.
        </p>
      )}
      <DataTable
        stickyFirstColumn
        rows={deploys.data?.items ?? []}
        columns={columns}
        rowKey={(d) => d.id}
        loading={deploys.isFetching && !deploys.data}
        entriesLabel="builds"
        emptyMessage="No builds yet. Publish something to start one."
        paging={{ page: lp.page, pageSize: lp.pageSize, total: deploys.data?.total ?? 0, onPageChange: (page) => lp.update({ page }), onPageSizeChange: (size) => lp.update({ size }) }}
      />
    </div>
  );
}
