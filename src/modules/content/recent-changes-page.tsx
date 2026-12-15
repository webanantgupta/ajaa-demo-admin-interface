import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { CellText } from '@/components/data/cell-text';
import { DataTable, type Column } from '@/components/data/data-table';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { RowActionsMenu } from '@/components/data/row-actions-menu';
import { StatusPill, type PillTone } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useListParams } from '@/lib/list-params';
import type { Paginated, PersonRef } from '@/lib/types';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';

interface Change {
  id: string;
  entryId: string;
  type: string;
  typeLabel: string;
  slug: string;
  title: string;
  action: 'saved' | 'published' | 'unpublished' | 'imported';
  version: number;
  note: string | null;
  createdAt: string;
  author: PersonRef | null;
  previous: { id: string; version: number } | null;
}

const ACTION: Record<Change['action'], { label: string; tone: PillTone }> = {
  saved: { label: 'Saved', tone: 'blue' },
  published: { label: 'Published', tone: 'green' },
  unpublished: { label: 'Unpublished', tone: 'orange' },
  imported: { label: 'Imported', tone: 'grey' },
};

/** Every change to website content, newest first, with one-click undo. */
export function RecentChangesPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useSessionStore((s) => s.me);
  const canWrite = hasPermission(me, 'content.write');
  const lp = useListParams(30);
  const action = lp.params.get('action') ?? 'all';
  const q = { action: action === 'all' ? undefined : action, q: lp.q || undefined, page: lp.page, pageSize: lp.pageSize };
  const list = useQuery({ queryKey: ['cms', 'history', q], queryFn: () => api<Paginated<Change>>('/cms/history', { query: q }), placeholderData: keepPreviousData });
  const [pending, setPending] = useState<{ change: Change; revisionId: string; version: number; undo: boolean } | null>(null);
  const restore = useMutation({
    mutationFn: (p: NonNullable<typeof pending>) => api(`/cms/entries/${p.change.entryId}/revisions/${p.revisionId}/restore`, { method: 'POST' }),
    onSuccess: (_d, p) => {
      toast.success(`Restored version ${p.version} into the draft. Publish it to make it live.`);
      setPending(null);
      void qc.invalidateQueries({ queryKey: ['cms'] });
      void navigate(`/content/${p.change.type}/${p.change.entryId}`);
    },
    onError: (e) => {
      setPending(null);
      toast.error(errorMessage(e));
    },
  });

  const columns: Column<Change>[] = [
    { id: 'when', header: 'When', cell: (c) => <span className="text-sm whitespace-nowrap">{formatDateTime(c.createdAt)}</span> },
    { id: 'who', header: 'Who', cell: (c) => <CellText value={c.author?.fullName ?? 'System'} limit="name" /> },
    {
      id: 'what',
      header: 'Content',
      cell: (c) => (
        <div className="flex min-w-0 flex-col">
          <Link to={`/content/${c.type}/${c.entryId}`} className="font-semibold text-primary hover:underline">
            <CellText value={c.title} limit="title" />
          </Link>
          <span className="text-xs text-muted">
            {c.typeLabel} · v{c.version}
            {c.note ? ` · ${c.note}` : ''}
          </span>
        </div>
      ),
    },
    { id: 'action', header: 'Change', cell: (c) => <StatusPill tone={ACTION[c.action].tone}>{ACTION[c.action].label}</StatusPill> },
  ];

  return (
    <div className="flex flex-col gap-5">
      <ConfirmDialog
        open={pending !== null}
        title={pending?.undo ? `Undo this change to “${pending.change.title}”?` : `Restore version ${pending?.version} of “${pending?.change.title}”?`}
        confirmLabel={pending?.undo ? 'Undo change' : 'Restore'}
        pending={restore.isPending}
        onCancel={() => setPending(null)}
        onConfirm={() => pending && restore.mutate(pending)}
      >
        Version {pending?.version} is copied into the draft as a new version (nothing is lost). The live website changes only when it is published.
      </ConfirmDialog>
      <PageHeader title="Recent changes" description="Every save and publish across website content, with who did it. Undo any change in one click." />
      <FilterCapsules
        label="Filter changes"
        active={action}
        onSelect={(k) => lp.update({ action: k === 'all' ? null : k })}
        items={[
          { key: 'all', label: 'All', count: undefined },
          { key: 'saved', label: 'Saved', count: undefined },
          { key: 'published', label: 'Published', count: undefined },
          { key: 'unpublished', label: 'Unpublished', count: undefined },
        ]}
      />
      <DataTable
        stickyFirstColumn
        rows={list.data?.items ?? []}
        columns={columns}
        rowKey={(c) => c.id}
        loading={list.isFetching}
        entriesLabel="changes"
        search={{ value: lp.search, onChange: lp.setSearch, placeholder: 'Search content title' }}
        paging={{ page: lp.page, pageSize: lp.pageSize, total: list.data?.total ?? 0, onPageChange: (page) => lp.update({ page }), onPageSizeChange: (size) => lp.update({ size }) }}
        rowActions={
          canWrite
            ? (c) => (
                <RowActionsMenu
                  label={`Actions for ${c.title}`}
                  actions={[
                    { label: `Undo (back to v${c.previous?.version ?? ''})`, icon: Undo2, hidden: !c.previous, onSelect: () => c.previous && setPending({ change: c, revisionId: c.previous.id, version: c.previous.version, undo: true }) },
                    { label: `Restore v${c.version}`, icon: RotateCcw, onSelect: () => setPending({ change: c, revisionId: c.id, version: c.version, undo: false }) },
                  ]}
                />
              )
            : undefined
        }
      />
    </div>
  );
}
