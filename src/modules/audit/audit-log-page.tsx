import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CellText } from '@/components/data/cell-text';
import { DataTable, type Column } from '@/components/data/data-table';
import { PageHeader } from '@/components/page-header';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useListParams } from '@/lib/list-params';
import type { AuditEntry, Paginated } from '@/lib/types';

/** Who changed what, newest first. */
export function AuditLogPage() {
  const lp = useListParams(25);
  const log = useQuery({
    queryKey: ['audit', lp.q, lp.page, lp.pageSize],
    queryFn: () => api<Paginated<AuditEntry>>('/audit-logs', { query: { q: lp.q || undefined, page: lp.page, pageSize: lp.pageSize } }),
    placeholderData: keepPreviousData,
  });
  const columns: Column<AuditEntry>[] = [
    { id: 'when', header: 'When', cell: (a) => <span className="text-sm whitespace-nowrap">{formatDateTime(a.createdAt)}</span> },
    { id: 'who', header: 'Who', cell: (a) => <CellText value={a.actor?.fullName ?? 'System'} limit="name" /> },
    { id: 'action', header: 'Action', cell: (a) => <code className="text-xs">{a.action}</code> },
    { id: 'summary', header: 'Details', cell: (a) => <CellText value={a.summary} limit="text" /> },
    { id: 'ip', header: 'IP', cell: (a) => <span className="text-xs text-muted">{a.ip ?? '—'}</span> },
  ];
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Audit log" description="Every change made in the admin: users, leads, exports and sign-in lockouts." />
      <DataTable
        stickyFirstColumn
        rows={log.data?.items ?? []}
        columns={columns}
        rowKey={(a) => a.id}
        loading={log.isFetching}
        entriesLabel="entries"
        search={{ value: lp.search, onChange: lp.setSearch, placeholder: 'Search details' }}
        paging={{ page: lp.page, pageSize: lp.pageSize, total: log.data?.total ?? 0, onPageChange: (page) => lp.update({ page }), onPageSizeChange: (size) => lp.update({ size }) }}
      />
    </div>
  );
}
