import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Eye, Send } from 'lucide-react';
import { CellText } from '@/components/data/cell-text';
import { DataTable, type Column } from '@/components/data/data-table';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { RowActionsMenu } from '@/components/data/row-actions-menu';
import { PageHeader } from '@/components/page-header';
import { api } from '@/lib/api';
import { useListParams } from '@/lib/list-params';
import type { Lead, LeadList, PersonRef } from '@/lib/types';
import { hasPermission, permissionScope, useSessionStore } from '@/stores/session-store';
import { useTransferLeads } from '../automation/use-transfer-leads';
import { CALLBACK_STATUS } from '../callbacks/callback-status';
import { contactColumn, enquiredColumn, ExportLeadsButton, leadColumn, ownerColumn, statusColumn } from './lead-columns';
import { LEAD_STATUSES, leadTitle, sourceLabel, topicLabel, TRANSFER_STATUS } from './lead-labels';
import { TransferPill } from './transfer-pill';

const CATEGORIES = ['project', 'other'];

/** Sales enquiries from the website (job applications have career-leads-page.tsx): project/other and status capsules, search, filters (project, source, type), server paging, CSV export. */
export function LeadsPage() {
  const me = useSessionStore((s) => s.me);
  const lp = useListParams(25);
  const status = lp.params.get('status') ?? 'all';
  const type = lp.params.get('type') ?? '';
  const category = CATEGORIES.includes(type) ? type : 'sales';
  const transfer = lp.list('transfer');
  const source = lp.list('source');
  const topic = lp.list('topic');
  const project = lp.list('project');
  const owner = lp.list('owner');
  const location = lp.list('location');
  const budget = lp.list('budget');
  const callback = lp.list('callback');
  const canTransfer = hasPermission(me, 'automation.manage');
  const send = useTransferLeads();
  const ownOnly = permissionScope(me, 'leads.read') === 'own';

  const query = {
    category,
    q: lp.q || undefined,
    status: status === 'all' ? undefined : status,
    source: source.join(',') || undefined,
    topic: topic.join(',') || undefined,
    project: project.join(',') || undefined,
    ownerId: owner.join(',') || undefined,
    location: location.join(',') || undefined,
    // One range per request: labels may contain commas.
    budget: budget.at(-1),
    callback: callback.join(',') || undefined,
    transfer: transfer.join(',') || undefined,
  };
  // Latest enquiry first: a returning customer's lead (same mobile within 24 h) moves back to the top.
  const sort = 'recent_activity';
  const leads = useQuery({
    queryKey: ['leads', query, sort, lp.page, lp.pageSize],
    queryFn: () => api<LeadList>('/leads', { query: { ...query, sort, page: lp.page, pageSize: lp.pageSize } }),
    placeholderData: keepPreviousData,
  });
  const people = useQuery({ queryKey: ['users', 'options'], queryFn: () => api<PersonRef[]>('/users/options'), enabled: !ownOnly });

  const data = leads.data;
  const columns: Column<Lead>[] = [
    leadColumn,
    contactColumn,
    { id: 'project', header: 'Property', cell: (l) => <CellText value={l.projectName ?? l.requirement} limit="name" /> },
    { id: 'topic', header: 'Type', cell: (l) => <span className="text-sm">{topicLabel(l.topic)}</span> },
    { id: 'source', header: 'Source', cell: (l) => <span className="text-sm capitalize">{sourceLabel(l.source)}</span> },
    ownerColumn,
    statusColumn,
    { id: 'transfer', header: 'CRM transfer', cell: (l) => <TransferPill transfer={l.transfer} /> },
    enquiredColumn('Last enquiry'),
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Leads"
        description={ownOnly ? 'Enquiries assigned to you.' : 'Property and other enquiries from the website.'}
        actions={<ExportLeadsButton query={query} filename="leads" />}
      />
      <FilterCapsules
        label="Show property or other enquiries"
        loading={!data}
        active={category}
        onSelect={(key) => lp.update({ type: key === 'sales' ? null : key })}
        items={[
          { key: 'sales', label: 'All enquiries', count: data?.categories.sales },
          { key: 'project', label: 'Property enquiries', count: data?.categories.project },
          { key: 'other', label: 'Other enquiries', count: data?.categories.other },
        ]}
      />
      <FilterCapsules
        label="Filter leads by status"
        loading={!data}
        active={status}
        onSelect={(key) => lp.update({ status: key === 'all' ? null : key })}
        items={[
          { key: 'all', label: 'All', count: data?.counts.all },
          ...LEAD_STATUSES.map((s) => ({ key: s.key, label: s.label, count: data?.counts[s.key] })),
        ]}
      />
      <DataTable
        rows={data?.items ?? []}
        columns={columns}
        rowKey={(l) => l.id}
        loading={leads.isFetching}
        entriesLabel="leads"
        emptyMessage="No leads yet. They appear here as soon as someone sends an enquiry on the website."
        minWidth={1080}
        stickyFirstColumn
        search={{ value: lp.search, onChange: lp.setSearch, placeholder: 'Search name, phone, email, property or LD-number' }}
        filters={[
          {
            id: 'project',
            title: 'Property',
            options: (data?.facets.project ?? []).map((f) => ({ value: f.value, label: f.label, count: f.count })),
            selected: project,
            onChange: (v) => lp.update({ project: v }),
          },
          {
            id: 'source',
            title: 'Source',
            options: (data?.facets.source ?? []).map((f) => ({ value: f.value, label: sourceLabel(f.value), count: f.count })),
            selected: source,
            onChange: (v) => lp.update({ source: v }),
          },
          {
            id: 'topic',
            title: 'Topic',
            options: (data?.facets.topic ?? []).map((f) => ({ value: f.value, label: topicLabel(f.value), count: f.count })),
            selected: topic,
            onChange: (v) => lp.update({ topic: v }),
          },
          { id: 'location', title: 'Location', options: (data?.facets.location ?? []).map((f) => ({ value: f.value, label: f.label, count: f.count })), selected: location, onChange: (v: string[]) => lp.update({ location: v }) },
          { id: 'budget', title: 'Budget', options: (data?.facets.budget ?? []).map((f) => ({ value: f.value, label: f.value, count: f.count })), selected: budget.slice(-1), onChange: (v: string[]) => lp.update({ budget: v.slice(-1) }) },
          {
            id: 'transfer',
            title: 'CRM transfer',
            options: Object.entries(TRANSFER_STATUS).map(([value, t]) => ({ value, label: t.label, ...(value === 'none' ? {} : { count: data?.facets.transfer.find((f) => f.value === value)?.count ?? 0 }) })),
            selected: transfer,
            onChange: (v: string[]) => lp.update({ transfer: v }),
          },
          { id: 'callback', title: 'Call back', options: Object.entries(CALLBACK_STATUS).map(([value, s]) => ({ value, label: s.label })), selected: callback, onChange: (v: string[]) => lp.update({ callback: v }) },
          ...(ownOnly
            ? []
            : [
                {
                  id: 'owner',
                  title: 'Owner',
                  options: [{ value: 'none', label: 'Unassigned' }, ...(people.data ?? []).map((p) => ({ value: p.id, label: p.fullName }))],
                  selected: owner,
                  onChange: (v: string[]) => lp.update({ owner: v }),
                },
              ]),
        ]}
        paging={{
          page: lp.page,
          pageSize: lp.pageSize,
          total: data?.total ?? 0,
          onPageChange: (page) => lp.update({ page }),
          onPageSizeChange: (size) => lp.update({ size }),
        }}
        rowActions={(l) => <RowActionsMenu label={`Actions for ${leadTitle(l)}`} actions={[
              { label: 'Open', icon: Eye, to: `/leads/${l.id}` },
              { label: 'Send to CRM', icon: Send, onSelect: () => send.mutate({ ids: [l.id] }), hidden: !canTransfer || l.status === 'spam' || l.transfer?.status === 'sent', disabled: send.isPending },
            ]} />}
      />
    </div>
  );
}
