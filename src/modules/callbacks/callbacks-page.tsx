import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { CellText } from '@/components/data/cell-text';
import { DataTable, type Column } from '@/components/data/data-table';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useListParams } from '@/lib/list-params';
import type { CallbackItem, CallbackStatus } from '@/lib/types';
import { hasPermission, permissionScope, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';
import { AssignList } from './assign-list';
import { CALLBACK_STATUS } from './callback-status';

const NEXT: Partial<Record<CallbackStatus, CallbackStatus[]>> = { assigned: ['in_progress', 'completed', 'not_reachable'], in_progress: ['completed', 'not_reachable'] };

interface List {
  items: CallbackItem[];
  total: number;
  counts: Record<string, number>;
}

/** The call-back queue: every request until it is completed. */
export function CallbacksPage() {
  const me = useSessionStore((s) => s.me);
  const qc = useQueryClient();
  const lp = useListParams(25);
  const status = lp.params.get('status') ?? 'all';
  const canAssign = hasPermission(me, 'leads.assign');
  const canUpdate = hasPermission(me, 'callbacks.update');
  const ownOnly = permissionScope(me, 'callbacks.read') === 'own';
  const [open, setOpen] = useState<CallbackItem | null>(null);
  const [note, setNote] = useState('');

  const list = useQuery({
    queryKey: ['callbacks', 'list', status, lp.page, lp.pageSize],
    queryFn: () => api<List>('/callbacks', { query: { status: status === 'all' ? undefined : status, page: lp.page, pageSize: lp.pageSize } }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  const update = useMutation({
    mutationFn: (body: { status?: CallbackStatus; note?: string }) => api<CallbackItem>(`/callbacks/${open!.id}`, { method: 'PATCH', body }),
    onSuccess: (c) => {
      toast.success('Call back updated.');
      setOpen(c);
      void qc.invalidateQueries({ queryKey: ['callbacks'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const manage = (c: CallbackItem) => {
    setOpen(c);
    setNote(c.note ?? '');
  };

  const data = list.data;
  const columns: Column<CallbackItem>[] = [
    {
      id: 'customer',
      header: 'Customer',
      cell: (c) => (
        <div className="flex flex-col">
          <Link to={`/leads/${c.lead.id}`} className="font-semibold text-primary hover:underline">
            <CellText value={c.lead.name ?? c.lead.phone} limit="name" />
          </Link>
          <span className="text-xs text-muted">{c.lead.displayNumber}</span>
        </div>
      ),
    },
    { id: 'phone', header: 'Phone', cell: (c) => <span className="text-sm">{c.lead.phone ?? '—'}</span> },
    { id: 'search', header: 'Looking for', cell: (c) => <span className="text-sm">{[c.lead.location, c.lead.budgets.join(', ')].filter(Boolean).join(' · ')}</span> },
    { id: 'requested', header: 'Requested', cell: (c) => <span className="text-sm whitespace-nowrap">{formatDateTime(c.requestedAt)}</span> },
    { id: 'assignee', header: 'Assigned to', cell: (c) => <CellText value={c.assignee?.fullName} limit="name" /> },
    { id: 'status', header: 'Status', cell: (c) => <StatusPill tone={CALLBACK_STATUS[c.status].tone}>{CALLBACK_STATUS[c.status].label}</StatusPill> },
    {
      id: 'manage',
      header: 'Action',
      cell: (c) => (
        <Button variant="outline" size="sm" onClick={() => manage(c)}>
          Manage
        </Button>
      ),
    },
  ];

  const isOpen = open && ['pending', 'assigned', 'in_progress'].includes(open.status);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Call-back requests" description={ownOnly ? 'Requests assigned to you.' : 'Visitors who asked the chatbot for a call back.'} />
      <FilterCapsules
        label="Filter requests by status"
        loading={!data}
        active={status}
        onSelect={(key) => lp.update({ status: key === 'all' ? null : key })}
        items={[{ key: 'all', label: 'All', count: data?.counts.all }, ...Object.entries(CALLBACK_STATUS).map(([key, s]) => ({ key, label: s.label, count: data?.counts[key] }))]}
      />
      <DataTable
        rows={data?.items ?? []}
        columns={columns}
        rowKey={(c) => c.id}
        loading={list.isFetching}
        entriesLabel="requests"
        emptyMessage="No call-back requests here."
        minWidth={960}
        paging={{
          page: lp.page,
          pageSize: lp.pageSize,
          total: data?.total ?? 0,
          onPageChange: (page) => lp.update({ page }),
          onPageSizeChange: (size) => lp.update({ size }),
        }}
      />
      <Drawer open={Boolean(open)} onClose={() => setOpen(null)} size="md" title={open ? `Call back · ${open.lead.name ?? open.lead.phone}` : ''}>
        {open && (
          <div className="flex flex-col gap-5">
            <p className="text-sm">
              <StatusPill tone={CALLBACK_STATUS[open.status].tone}>{CALLBACK_STATUS[open.status].label}</StatusPill> {open.lead.phone}
              {open.assignee && ` · ${open.assignee.fullName}`}
            </p>
            {canUpdate && NEXT[open.status] && (
              <div className="flex flex-wrap gap-2">
                {NEXT[open.status]!.map((s) => (
                  <Button key={s} variant="outline" disabled={update.isPending} onClick={() => update.mutate({ status: s })}>
                    Mark {CALLBACK_STATUS[s].label.toLowerCase()}
                  </Button>
                ))}
              </div>
            )}
            {canUpdate && (
              <form
                className="flex flex-col gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  update.mutate({ note });
                }}
              >
                <Field label="Note">
                  <Textarea value={note} maxLength={1000} rows={3} onChange={(e) => setNote(e.target.value)} />
                </Field>
                <Button type="submit" className="self-end" disabled={update.isPending}>
                  Save note
                </Button>
              </form>
            )}
            {canAssign && isOpen && (
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">{open.assignee ? 'Reassign to' : 'Assign to'}</h3>
                <AssignList request={open} onDone={() => setOpen(null)} />
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
