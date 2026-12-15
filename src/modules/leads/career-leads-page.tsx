import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ExternalLink, Eye } from 'lucide-react';
import { CellText } from '@/components/data/cell-text';
import { DataTable, type Column } from '@/components/data/data-table';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { RowActionsMenu } from '@/components/data/row-actions-menu';
import { PageHeader } from '@/components/page-header';
import { api } from '@/lib/api';
import { useListParams } from '@/lib/list-params';
import type { Lead, LeadList, PersonRef } from '@/lib/types';
import { permissionScope, useSessionStore } from '@/stores/session-store';
import { contactColumn, enquiredColumn, ExportLeadsButton, leadColumn, ownerColumn, statusColumn } from './lead-columns';
import { LEAD_STATUSES, leadTitle } from './lead-labels';

const answer = (l: Lead, key: string) => {
  const v = l.formData?.[key];
  return typeof v === 'string' && v.trim() ? v.trim() : null;
};
/** The applicant typed this address: only a web link may become a link. */
const resume = (l: Lead) => {
  const v = answer(l, 'resumeUrl');
  return v && /^https?:\/\//i.test(v) ? v : null;
};

const columns: Column<Lead>[] = [
  { ...leadColumn, header: 'Applicant' },
  contactColumn,
  { id: 'opening', header: 'Opening', cell: (l) => <CellText value={answer(l, 'opening')} limit="name" /> },
  { id: 'company', header: 'Current organisation', cell: (l) => <CellText value={l.company} limit="name" /> },
  {
    id: 'resume',
    header: 'CV',
    cell: (l) => {
      const url = resume(l);
      return url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline" aria-label={`CV of ${leadTitle(l)} (opens in a new tab)`}>
          Open <ExternalLink className="size-3.5" aria-hidden />
        </a>
      ) : (
        <span className="text-sm text-muted">—</span>
      );
    },
  },
  ownerColumn,
  statusColumn,
  enquiredColumn('Applied'),
];

/** Job applications from the website. They are never sent to the CRM. */
export function CareerLeadsPage() {
  const ownOnly = permissionScope(useSessionStore((s) => s.me), 'leads.read') === 'own';
  const lp = useListParams(25);
  const status = lp.params.get('status') ?? 'all';
  const owner = lp.list('owner');
  const query = {
    category: 'career',
    q: lp.q || undefined,
    status: status === 'all' ? undefined : status,
    ownerId: owner.join(',') || undefined,
  };
  const leads = useQuery({
    queryKey: ['leads', query, lp.page, lp.pageSize],
    queryFn: () => api<LeadList>('/leads', { query: { ...query, sort: 'recent_activity', page: lp.page, pageSize: lp.pageSize } }),
    placeholderData: keepPreviousData,
  });
  const people = useQuery({ queryKey: ['users', 'options'], queryFn: () => api<PersonRef[]>('/users/options'), enabled: !ownOnly });
  const data = leads.data;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Career leads"
        description={ownOnly ? 'Job applications assigned to you.' : 'Job applications from the website’s Career page.'}
        actions={<ExportLeadsButton query={query} filename="career-leads" />}
      />
      <FilterCapsules
        label="Filter applications by status"
        loading={!data}
        active={status}
        onSelect={(key) => lp.update({ status: key === 'all' ? null : key })}
        items={[
          { key: 'all', label: 'All', count: data?.counts.all },
          // Sales stages that make no sense for an applicant are listed only if one has that status.
          ...LEAD_STATUSES.filter((s) => !['site_visit_scheduled', 'negotiation', 'won'].includes(s.key) || (data?.counts[s.key] ?? 0) > 0).map((s) => ({
            key: s.key,
            label: s.label,
            count: data?.counts[s.key],
          })),
        ]}
      />
      <DataTable
        rows={data?.items ?? []}
        columns={columns}
        rowKey={(l) => l.id}
        loading={leads.isFetching}
        entriesLabel="applications"
        emptyMessage="No job applications yet. They appear here as soon as someone applies on the Career page."
        minWidth={980}
        stickyFirstColumn
        search={{ value: lp.search, onChange: lp.setSearch, placeholder: 'Search name, phone, email or LD-number' }}
        filters={
          ownOnly
            ? []
            : [
                {
                  id: 'owner',
                  title: 'Owner',
                  options: [{ value: 'none', label: 'Unassigned' }, ...(people.data ?? []).map((p) => ({ value: p.id, label: p.fullName }))],
                  selected: owner,
                  onChange: (v: string[]) => lp.update({ owner: v }),
                },
              ]
        }
        paging={{
          page: lp.page,
          pageSize: lp.pageSize,
          total: data?.total ?? 0,
          onPageChange: (page) => lp.update({ page }),
          onPageSizeChange: (size) => lp.update({ size }),
        }}
        rowActions={(l) => <RowActionsMenu label={leadTitle(l)} actions={[{ label: 'Open', icon: Eye, to: `/leads/${l.id}` }]} />}
      />
    </div>
  );
}
