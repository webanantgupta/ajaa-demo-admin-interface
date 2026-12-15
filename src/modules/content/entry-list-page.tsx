import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ExternalLink, Pencil, Plus } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { CellText } from '@/components/data/cell-text';
import { DataTable, type Column } from '@/components/data/data-table';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { RowActionsMenu } from '@/components/data/row-actions-menu';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime, formatListDate } from '@/lib/format';
import { useListParams } from '@/lib/list-params';
import type { EntryList, EntrySummary } from '@/lib/types';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';
import { ENTRY_STATUS, useContentTypes, WEBSITE } from './use-types';

/** Entries of one content type, in website order. */
export function EntryListPage() {
  const { type = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useSessionStore((s) => s.me);
  const types = useContentTypes();
  const t = types.data?.find((x) => x.key === type);
  const lp = useListParams(200);
  const status = lp.params.get('status') ?? 'all';
  const canWrite = hasPermission(me, 'content.write');
  const canPublish = hasPermission(me, 'content.publish');

  const list = useQuery({
    queryKey: ['cms', 'entries', type, lp.q, status],
    queryFn: () => api<EntryList>('/cms/entries', { query: { type, q: lp.q || undefined, status: status === 'all' ? undefined : status, pageSize: 200 } }),
    placeholderData: keepPreviousData,
  });
  const reorder = useMutation({
    mutationFn: (ids: string[]) => api('/cms/entries/reorder', { method: 'POST', body: { type, ids } }),
    onSuccess: () => {
      toast.success('Order saved. The website rebuilds shortly.');
      void qc.invalidateQueries({ queryKey: ['cms', 'entries', type] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const rows = list.data?.items ?? [];
  // One page (pricing, site settings, home, about…): open it straight in the editor. Its Back button
  // returns to the content overview, so this never bounces.
  if (t && t.kind !== 'collection' && status === 'all' && !lp.q && rows.length === 1) return <Navigate to={`/content/${type}/${rows[0]!.id}`} replace />;
  const canReorder = canPublish && status === 'all' && !lp.q && rows.length > 1;
  const moveTo = (i: number, to: number) => {
    const ids = rows.map((r) => r.id);
    const [id] = ids.splice(i, 1);
    ids.splice(to, 0, id!);
    reorder.mutate(ids);
  };

  const columns: Column<EntrySummary>[] = [
    {
      id: 'title',
      header: 'Title',
      cell: (e) => (
        <div className="flex min-w-0 flex-col">
          <Link to={`/content/${type}/${e.id}`} className="font-semibold text-primary hover:underline">
            <CellText value={e.title} limit="title" />
          </Link>
          <span className="text-xs text-muted">{e.url ?? e.slug}</span>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (e) => (
        <div className="flex flex-wrap gap-1">
          <StatusPill tone={ENTRY_STATUS[e.status].tone}>{ENTRY_STATUS[e.status].label}</StatusPill>
          {e.isLive && e.hasUnpublishedChanges && (
            <StatusPill tone="amber" sub>
              Unpublished changes
            </StatusPill>
          )}
          {e.scheduledAt && (
            <StatusPill tone="blue" sub>
              Scheduled {formatListDate(e.scheduledAt)}
            </StatusPill>
          )}
        </div>
      ),
    },
    { id: 'updated', header: 'Last edited', cell: (e) => <span className="text-sm" title={formatDateTime(e.updatedAt)}>{formatListDate(e.updatedAt)}{e.updatedBy ? ` · ${e.updatedBy.fullName}` : ''}</span> },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t?.plural ?? 'Content'}
        description={t?.description}
        onBack={() => void navigate('/content')}
        backLabel="All content"
        actions={
          t?.kind === 'collection' && canWrite && (
            <Button onClick={() => void navigate(`/content/${type}/new`)}>
              <Plus className="size-4" aria-hidden /> New {t.label.toLowerCase()}
            </Button>
          )
        }
      />
      <FilterCapsules
        label="Filter by status"
        loading={!list.data}
        active={status}
        onSelect={(k) => lp.update({ status: k === 'all' ? null : k })}
        items={[
          { key: 'all', label: 'All', count: list.data?.counts.all },
          { key: 'published', label: 'Published', count: list.data?.counts.published },
          { key: 'changed', label: 'Unpublished changes', count: list.data?.counts.changed },
          { key: 'draft', label: 'Draft', count: list.data?.counts.draft },
          { key: 'in_review', label: 'In review', count: list.data?.counts.in_review },
          { key: 'scheduled', label: 'Scheduled', count: list.data?.counts.scheduled },
        ]}
      />
      <DataTable
        stickyFirstColumn
        rows={rows}
        columns={columns}
        rowKey={(e) => e.id}
        loading={list.isFetching}
        entriesLabel={t?.plural.toLowerCase() ?? 'entries'}
        initialPageSize={50}
        search={{ value: lp.search, onChange: lp.setSearch, placeholder: 'Search title or address' }}
        rowActions={(e) => {
          const i = rows.indexOf(e);
          return (
            <RowActionsMenu
              label={`Actions for ${e.title}`}
              actions={[
                { label: 'Edit', icon: Pencil, to: `/content/${type}/${e.id}` },
                { label: 'View on site', icon: ExternalLink, hidden: !e.isLive || !e.url, onSelect: () => window.open(`${WEBSITE}${e.url}`, '_blank', 'noopener') },
                { label: 'Move up', icon: ArrowUp, hidden: !canReorder || i <= 0, onSelect: () => moveTo(i, i - 1) },
                { label: 'Move down', icon: ArrowDown, hidden: !canReorder || i >= rows.length - 1, onSelect: () => moveTo(i, i + 1) },
              ]}
            />
          );
        }}
      />
    </div>
  );
}
