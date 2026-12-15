import { LOGIN_EVENTS } from '@/modules/account/login-events';
import type { FacetedPage, SignInActivityEntry } from '@/lib/types';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { Link } from 'react-router';
import { CellText } from '@/components/data/cell-text';
import { DataTable, type Column } from '@/components/data/data-table';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { RowActionsMenu } from '@/components/data/row-actions-menu';
import { StatusPill } from '@/components/data/status-pill';
import { Forbidden } from '@/components/forbidden';
import { PageHeader } from '@/components/page-header';
import { FormError } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/api';
import { fetchAllPages } from '@/lib/fetch-all';
import { formatDateTime } from '@/lib/format';
import { useListParams } from '@/lib/list-params';
import { LOGIN_EVENT_LABEL, LOGIN_EVENT_PILL } from '@/modules/account/login-events';
import { hasPermission, useSessionStore } from '@/stores/session-store';

/** The events with a capsule of their own; every event is in the Filter menu. */
const CAPSULE_EVENTS = ['otp_verified', 'otp_failed', 'otp_locked', 'logout'] as const;

const label = (event: string) => LOGIN_EVENT_LABEL[event] ?? event;

/** Every sign-in event across the organisation, newest first. */
export function SignInActivityPage() {
  const me = useSessionStore((s) => s.me);
  const allowed = hasPermission(me, 'audit.read');
  const canSeeEmployees = hasPermission(me, 'users.read');
  const list = useListParams(25);
  const events = list.list('event');
  const filter = { q: list.q, event: events.join(',') };

  const query = useQuery({
    queryKey: ['security', 'login-history', { ...filter, page: list.page, size: list.pageSize }],
    queryFn: () =>
      api<FacetedPage<SignInActivityEntry>>('/security/login-history', {
        query: { ...filter, page: list.page, pageSize: list.pageSize },
      }),
    placeholderData: keepPreviousData,
    enabled: allowed,
    refetchInterval: 30_000,
  });

  if (!allowed) return <Forbidden />;
  const data = query.data;

  const columns: Column<SignInActivityEntry>[] = [
    {
      id: 'when',
      header: 'When',
      cell: (s) => (
        <span className="whitespace-nowrap tabular-nums">{formatDateTime(s.occurredAt)}</span>
      ),
      csv: (s) => s.occurredAt,
    },
    {
      id: 'who',
      header: 'Who',
      cell: (s) =>
        s.employee ? (
          canSeeEmployees ? (
            <Link
              to={`/users?q=${encodeURIComponent(s.employee.email)}`}
              className="font-bold text-primary hover:underline"
            >
              <CellText value={s.employee.fullName} limit="name" />
            </Link>
          ) : (
            <CellText value={s.employee.fullName} limit="name" />
          )
        ) : (
          <span className="text-muted">
            <CellText value={s.usernameAttempted} limit="name" />{' '}
            <span className="text-xs">(no such user)</span>
          </span>
        ),
      csv: (s) => s.employee?.fullName ?? s.usernameAttempted,
    },
    {
      id: 'event',
      header: 'Event',
      cell: (s) => (
        <StatusPill tone={LOGIN_EVENT_PILL[s.event] ?? 'grey'}>{label(s.event)}</StatusPill>
      ),
      csv: (s) => label(s.event),
    },
    {
      id: 'ip',
      header: 'IP address',
      cell: (s) => <CellText value={s.ipAddress} limit="code" className="font-mono text-xs" />,
      csv: (s) => s.ipAddress,
    },
    {
      id: 'device',
      header: 'Browser',
      cell: (s) => <CellText value={s.userAgent} limit="title" className="text-xs text-muted" />,
      csv: (s) => s.userAgent,
    },
  ];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <PageHeader
        title="Sign-in activity"
        description="Every sign-in event, including usernames that don’t exist, newest first"
      />

      <FilterCapsules
        label="Filter sign-in activity by event"
        loading={!data && query.isPending}
        items={[
          { key: 'all', label: 'All', count: data?.counts['all'] },
          ...CAPSULE_EVENTS.map((e) => ({ key: e, label: label(e), count: data?.counts[e] ?? 0 })),
        ]}
        active={events.length === 1 ? events[0]! : events.length === 0 ? 'all' : ''}
        onSelect={(k) => list.update({ event: k === 'all' ? null : k })}
      />

      <FormError message={query.error ? errorMessage(query.error) : undefined} />

      <DataTable
        stickyFirstColumn
        rows={data?.items ?? []}
        columns={columns}
        rowKey={(s) => s.id}
        loading={query.isFetching && !data}
        entriesLabel="events"
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: 'Search username or name',
        }}
        paging={{
          page: list.page,
          pageSize: list.pageSize,
          total: data?.total ?? 0,
          onPageChange: (p) => list.update({ page: p }),
          onPageSizeChange: (s) => list.update({ size: s }),
        }}
        filters={[
          {
            id: 'event',
            title: 'Event',
            options: LOGIN_EVENTS.map((e) => ({
              value: e,
              label: label(e),
              count: data?.facets['event']?.[e] ?? 0,
            })),
            selected: events,
            onChange: (v) => list.update({ event: v }),
          },
        ]}
        exportFile="sign-in-activity"
        onExport={() => fetchAllPages<SignInActivityEntry>('/security/login-history', filter)}
        rowActions={(s) =>
          s.employee && canSeeEmployees ? (
            <RowActionsMenu
              label={s.employee.fullName}
              actions={[{ label: 'View user', icon: Eye, to: `/users?q=${encodeURIComponent(s.employee.email)}` }]}
            />
          ) : null
        }
      />
    </div>
  );
}
