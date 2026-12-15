import type { FacetedPage, LoginHistoryEntry, SessionSummary } from '@/lib/types';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, Monitor, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { CellText } from '@/components/data/cell-text';
import { DataTable, type Column } from '@/components/data/data-table';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { SkeletonText } from '@/components/data/skeleton';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FormError } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/api';
import { fetchAllPages } from '@/lib/fetch-all';
import { formatDateTime } from '@/lib/format';
import { useListParams } from '@/lib/list-params';
import { LOGIN_EVENT_LABEL, LOGIN_EVENT_PILL } from './login-events';
import { useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';

/** A short, readable device description from a user-agent string. */
export function describeDevice(userAgent: string | null): string {
  if (!userAgent) return 'Unknown device';
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /Firefox\//.test(userAgent)
      ? 'Firefox'
      : /Chrome\//.test(userAgent)
        ? 'Chrome'
        : /Safari\//.test(userAgent)
          ? 'Safari'
          : 'Browser';
  const os = /Windows/.test(userAgent)
    ? 'Windows'
    : /Android/.test(userAgent)
      ? 'Android'
      : /iPhone|iPad/.test(userAgent)
        ? 'iOS'
        : /Mac OS X/.test(userAgent)
          ? 'macOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : null;
  return os ? `${browser} on ${os}` : browser;
}

type Pending = { kind: 'one'; session: SessionSummary } | { kind: 'others' } | null;

/**
 * Account → My sessions (like OGSP's Login History): devices signed in now, each can be signed
 * out (with a confirmation), and the caller's own sign-in history with event capsules.
 */
/** Security alert option: email me when my account signs in from a new device or network. */
function SignInAlertsCard() {
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: ['me', 'security'], queryFn: () => api<{ signInAlerts: boolean }>('/me/security') });
  const save = useMutation({
    mutationFn: (signInAlerts: boolean) => api<{ signInAlerts: boolean }>('/me/security', { method: 'PATCH', body: { signInAlerts } }),
    onSuccess: (d) => {
      qc.setQueryData(['me', 'security'], d);
      toast.success(d.signInAlerts ? 'Sign-in alerts are on.' : 'Sign-in alerts are off.');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const on = settings.data?.signInAlerts ?? true;
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-4 p-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <ShieldAlert className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Security alerts</p>
          <p className="text-xs text-muted">
            Email me when my account signs in from a new device or network, or when someone enters too many wrong codes for it.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            role="switch"
            className="size-4 accent-[var(--primary)]"
            checked={on}
            disabled={settings.isPending || save.isPending}
            onChange={(e) => save.mutate(e.target.checked)}
          />
          {on ? 'On' : 'Off'}
        </label>
      </CardContent>
    </Card>
  );
}

export function SessionsPage() {
  const queryClient = useQueryClient();
  const signedOut = useSessionStore((s) => s.signedOut);
  const [pending, setPending] = useState<Pending>(null);
  const query = useQuery({
    queryKey: ['me', 'sessions'],
    queryFn: () => api<SessionSummary[]>('/me/sessions'),
  });

  const revoke = useMutation({
    mutationFn: (session: SessionSummary) =>
      api(`/me/sessions/${session.id}`, { method: 'DELETE' }).then(() => session),
    onSuccess: (session) => {
      setPending(null);
      if (session.current) {
        queryClient.clear();
        signedOut('logout');
        return;
      }
      toast.success(`${describeDevice(session.userAgent)} was signed out.`);
      void queryClient.invalidateQueries({ queryKey: ['me', 'sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['me', 'login-history'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const revokeOthers = useMutation({
    mutationFn: () => api<{ revoked: number }>('/me/sessions/revoke-others', { method: 'POST' }),
    onSuccess: ({ revoked }) => {
      setPending(null);
      toast.success(
        revoked === 1 ? '1 other device signed out.' : `${revoked} other devices signed out.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['me', 'sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['me', 'login-history'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const others = query.data?.filter((s) => !s.current).length ?? 0;
  const one = pending?.kind === 'one' ? pending.session : null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageHeader
        title="My sessions"
        description="Devices signed in to your account now, and your sign-in history. Sign out any device you don’t recognise."
        actions={
          <Button
            variant="outline"
            disabled={others === 0 || revokeOthers.isPending}
            onClick={() => setPending({ kind: 'others' })}
          >
            <LogOut className="size-4" aria-hidden />
            Sign out other devices
          </Button>
        }
      />
      <FormError message={query.error ? errorMessage(query.error) : undefined} />

      <SignInAlertsCard />

      <section aria-labelledby="active-sessions" className="flex flex-col gap-3">
        <h2 id="active-sessions" className="text-base font-bold text-primary">
          Active sessions {query.data && <span className="text-muted">({query.data.length})</span>}
        </h2>
        <Card>
          <CardContent className="p-0">
            {query.isPending ? (
              <div role="status" aria-label="Loading" className="p-5">
                <SkeletonText lines={4} />
              </div>
            ) : (
              <ul className="divide-y">
                {query.data?.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <Monitor className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        {describeDevice(s.userAgent)}
                        {s.current && <StatusPill tone="green">This device</StatusPill>}
                      </div>
                      <div className="text-xs text-muted">
                        {s.ipAddress ?? 'Unknown IP'} · signed in {formatDateTime(s.createdAt)} ·
                        last active {formatDateTime(s.lastSeenAt)} · expires{' '}
                        {formatDateTime(s.expiresAt)}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={revoke.isPending}
                      onClick={() => setPending({ kind: 'one', session: s })}
                    >
                      {s.current ? 'Sign out' : 'Sign out device'}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <LoginHistory />

      <ConfirmDialog
        open={pending !== null}
        title={
          pending?.kind === 'others'
            ? 'Sign out other devices?'
            : one?.current
              ? 'Sign out of this device?'
              : 'Sign out this device?'
        }
        confirmLabel={pending?.kind === 'others' ? 'Sign out others' : 'Sign out'}
        danger
        pending={revoke.isPending || revokeOthers.isPending}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending?.kind === 'others') revokeOthers.mutate();
          else if (one) revoke.mutate(one);
        }}
      >
        {pending?.kind === 'others'
          ? `${others === 1 ? '1 other device' : `${others} other devices`} will be signed out and need a new sign-in code.`
          : one?.current
            ? 'You will be signed out here and taken to the sign-in page.'
            : `${one ? describeDevice(one.userAgent) : 'That device'} will be signed out and need a new sign-in code.`}
      </ConfirmDialog>
    </div>
  );
}

const HISTORY_CAPSULES = [
  'otp_verified',
  'link_verified',
  'otp_failed',
  'logout',
  'session_revoked',
] as const;

/** The caller's own sign-in history (`GET /me/login-history`). */
function LoginHistory() {
  const list = useListParams();
  const events = list.list('event');
  const query = useQuery({
    queryKey: ['me', 'login-history', events.join(','), list.page, list.pageSize],
    queryFn: () =>
      api<FacetedPage<LoginHistoryEntry>>('/me/login-history', {
        query: { event: events.join(','), page: list.page, pageSize: list.pageSize },
      }),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const capsule = events.length === 1 ? events[0]! : events.length === 0 ? 'all' : '';

  const columns: Column<LoginHistoryEntry>[] = [
    {
      id: 'when',
      header: 'Date & time',
      cell: (h) => <span className="whitespace-nowrap">{formatDateTime(h.occurredAt)}</span>,
      csv: (h) => h.occurredAt,
    },
    {
      id: 'event',
      header: 'Activity',
      cell: (h) => (
        <StatusPill tone={LOGIN_EVENT_PILL[h.event] ?? 'grey'}>
          {LOGIN_EVENT_LABEL[h.event] ?? h.event}
        </StatusPill>
      ),
      csv: (h) => LOGIN_EVENT_LABEL[h.event] ?? h.event,
    },
    {
      id: 'device',
      header: 'Device',
      cell: (h) => <CellText value={describeDevice(h.userAgent)} limit="label" />,
      csv: (h) => describeDevice(h.userAgent),
    },
    {
      id: 'ip',
      header: 'IP address',
      cell: (h) => <span className="font-mono text-xs">{h.ipAddress ?? '—'}</span>,
      csv: (h) => h.ipAddress ?? '',
    },
  ];

  return (
    <section aria-labelledby="login-history" className="flex flex-col gap-3">
      <h2 id="login-history" className="text-base font-bold text-primary">
        Sign-in history
      </h2>
      <FilterCapsules
        label="Filter sign-in history"
        loading={!data && query.isPending}
        items={[
          { key: 'all', label: 'All', count: data?.counts['all'] },
          ...HISTORY_CAPSULES.map((e) => ({
            key: e,
            label: LOGIN_EVENT_LABEL[e] ?? e,
            count: data?.counts[e] ?? 0,
          })),
        ]}
        active={capsule}
        onSelect={(k) => list.update({ event: k === 'all' || k === capsule ? null : k })}
      />
      <FormError message={query.error ? errorMessage(query.error) : undefined} />
      <DataTable
        stickyFirstColumn
        rows={data?.items ?? []}
        columns={columns}
        rowKey={(h) => h.id}
        loading={query.isFetching}
        entriesLabel="sign-ins"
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
            title: 'Activity',
            options: Object.keys(LOGIN_EVENT_LABEL).map((e) => ({
              value: e,
              label: LOGIN_EVENT_LABEL[e]!,
              count: data?.counts[e] ?? 0,
            })),
            selected: events,
            onChange: (v) => list.update({ event: v }),
          },
        ]}
        exportFile="my-sign-in-history"
        onExport={() =>
          fetchAllPages<LoginHistoryEntry>('/me/login-history', { event: events.join(',') })
        }
      />
    </section>
  );
}
