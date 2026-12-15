import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, LayoutGrid, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { PageSkeleton } from '@/components/data/skeleton';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Drawer } from '@/components/ui/drawer';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ApiError, api, errorMessage } from '@/lib/api';
import type { PersonRef, RoleInfo } from '@/lib/types';
import { toast } from '@/stores/toast-store';
import { RANGES, WidgetCard, type Source, type Widget } from './widgets';

interface Dashboard {
  id: string;
  name: string;
  description: string | null;
  sharedWithRoles: string[];
  widgets: Widget[];
  owner: PersonRef | null;
  canEdit: boolean;
}
interface Draft {
  name: string;
  description: string;
  sharedWithRoles: string[];
  widgets: Widget[];
}

const useSources = () => useQuery({ queryKey: ['insights', 'sources'], queryFn: () => api<Source[]>('/insights/sources'), staleTime: 300_000 });

/** All dashboards I own or that are shared with one of my roles. */
export function DashboardsPage() {
  const navigate = useNavigate();
  const list = useQuery({ queryKey: ['insights', 'dashboards'], queryFn: () => api<Dashboard[]>('/insights/dashboards') });
  const create = useMutation({
    mutationFn: () => api<Dashboard>('/insights/dashboards', { method: 'POST', body: { name: 'New dashboard', widgets: [] } }),
    onSuccess: (d) => void navigate(`/dashboards/${d.id}?edit=1`),
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="My dashboards"
        description="Build your own view from KPIs, status counts, charts and tables, and share it with roles. Everyone sees only the data their role allows."
        actions={
          <Button onClick={() => create.mutate()} disabled={create.isPending}>
            {create.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />} New dashboard
          </Button>
        }
      />
      {list.isPending ? (
        <PageSkeleton cards={2} />
      ) : (list.data ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted">No dashboards yet. Create one and add widgets.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.data!.map((d) => (
            <li key={d.id}>
              <Link to={`/dashboards/${d.id}`}>
                <Card className="flex h-full flex-col gap-2 p-4 hover:border-primary/40">
                  <div className="flex items-center gap-2">
                    <LayoutGrid className="size-4 text-primary" aria-hidden />
                    <h3 className="truncate font-semibold text-primary">{d.name}</h3>
                  </div>
                  {d.description && <p className="text-sm text-muted">{d.description}</p>}
                  <p className="mt-auto text-xs text-muted">
                    {d.widgets.length} widget{d.widgets.length === 1 ? '' : 's'} · {d.canEdit ? 'Yours' : `Shared by ${d.owner?.fullName ?? 'a colleague'}`}
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One dashboard; its owner can switch to edit mode (name, sharing, widgets). */
export function DashboardPage() {
  const { id = '' } = useParams();
  const dash = useQuery({ queryKey: ['insights', 'dashboard', id], queryFn: () => api<Dashboard>(`/insights/dashboards/${id}`) });
  const sources = useSources();
  if (dash.isPending || sources.isPending) return <PageSkeleton cards={3} />;
  if (dash.isError) return <p className="py-16 text-center text-sm text-danger">{errorMessage(dash.error)}</p>;
  return <DashboardView key={dash.data.id} d={dash.data} sources={sources.data ?? []} />;
}

function DashboardView({ d, sources }: { d: Dashboard; sources: Source[] }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(() => d.canEdit && new URLSearchParams(window.location.search).get('edit') === '1');
  const [draft, setDraft] = useState<Draft>({ name: d.name, description: d.description ?? '', sharedWithRoles: d.sharedWithRoles, widgets: d.widgets });
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<RoleInfo[]>('/roles'), enabled: editing });
  const byKey = new Map(sources.map((s) => [s.key, s]));
  const widgets = editing ? draft.widgets : d.widgets;

  const save = useMutation({
    mutationFn: () => api<Dashboard>(`/insights/dashboards/${d.id}`, { method: 'PUT', body: draft }),
    onSuccess: (u) => {
      qc.setQueryData(['insights', 'dashboard', d.id], u);
      void qc.invalidateQueries({ queryKey: ['insights', 'dashboards'] });
      setEditing(false);
      toast.success('Dashboard saved.');
    },
    onError: (e) => toast.error(e instanceof ApiError && e.problem.errors ? Object.values(e.problem.errors)[0]?.[0] ?? errorMessage(e) : errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => api(`/insights/dashboards/${d.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['insights', 'dashboards'] });
      void navigate('/dashboards');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const setW = (i: number, w: Partial<Widget>) => setDraft({ ...draft, widgets: draft.widgets.map((x, j) => (j === i ? { ...x, ...w } : x)) });
  const move = (i: number, to: number) => {
    const ws = [...draft.widgets];
    const [x] = ws.splice(i, 1);
    ws.splice(to, 0, x!);
    setDraft({ ...draft, widgets: ws });
  };
  const groups = [...new Set(sources.map((s) => s.group))];

  return (
    <div className="flex flex-col gap-5">
      <ConfirmDialog open={confirmDelete} title={`Delete “${d.name}”?`} confirmLabel="Delete" danger pending={remove.isPending} onCancel={() => setConfirmDelete(false)} onConfirm={() => remove.mutate()}>
        It is removed for everyone it was shared with.
      </ConfirmDialog>
      <PageHeader
        title={editing ? 'Edit dashboard' : d.name}
        description={editing ? undefined : (d.description ?? (d.canEdit ? undefined : `Shared by ${d.owner?.fullName ?? 'a colleague'}`))}
        onBack={() => void navigate('/dashboards')}
        backLabel="All dashboards"
        actions={
          d.canEdit &&
          (editing ? (
            <>
              <Button variant="outline" className="text-danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" aria-hidden /> Delete
              </Button>
              <Button variant="outline" onClick={() => (setDraft({ name: d.name, description: d.description ?? '', sharedWithRoles: d.sharedWithRoles, widgets: d.widgets }), setEditing(false))}>
                Cancel
              </Button>
              <Button onClick={() => save.mutate()} disabled={save.isPending || draft.name.trim().length < 2}>
                {save.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />} Save
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="size-4" aria-hidden /> Edit
            </Button>
          ))
        }
      />

      {editing && (
        <Card className="grid gap-4 p-4 md:grid-cols-2">
          <Field label="Name" required>
            <Input value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <Field label="Description">
            <Input value={draft.description} maxLength={300} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          </Field>
          <fieldset className="md:col-span-2">
            <legend className="mb-1.5 text-sm font-medium">Share with roles</legend>
            <div className="flex flex-wrap gap-2">
              {(roles.data ?? []).map((r) => {
                const on = draft.sharedWithRoles.includes(r.key);
                return (
                  <button
                    key={r.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setDraft({ ...draft, sharedWithRoles: on ? draft.sharedWithRoles.filter((x) => x !== r.key) : [...draft.sharedWithRoles, r.key] })}
                    className={on ? 'rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs font-semibold text-primary' : 'rounded-full border px-3 py-1 text-xs text-muted hover:text-foreground'}
                  >
                    {r.name}
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-xs text-muted">People in these roles can open it; each widget still shows only data their own role allows.</p>
          </fieldset>
        </Card>
      )}

      {widgets.length === 0 && !editing ? (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted">This dashboard is empty.{d.canEdit ? ' Choose Edit to add widgets.' : ''}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {widgets.map((w, i) => (
            <WidgetCard
              key={w.id ?? `${w.source}-${i}`}
              widget={w}
              source={byKey.get(w.source)}
              actions={
                editing && (
                  <span className="flex shrink-0 items-center gap-1">
                    <Select value={String(w.days)} size="sm" className="w-28" onChange={(e) => setW(i, { days: Number(e.target.value) })} aria-label="Period">
                      {RANGES.map((r) => (
                        <option key={r.days} value={r.days}>
                          {r.label}
                        </option>
                      ))}
                    </Select>
                    <Select value={w.size} size="sm" className="w-24" onChange={(e) => setW(i, { size: e.target.value as Widget['size'] })} aria-label="Width">
                      <option value="sm">Small</option>
                      <option value="md">Wide</option>
                      <option value="lg">Full</option>
                    </Select>
                    <Button variant="ghost" size="icon" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, i - 1)}>
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Move later" disabled={i === widgets.length - 1} onClick={() => move(i, i + 1)}>
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Remove widget" onClick={() => setDraft({ ...draft, widgets: draft.widgets.filter((_, j) => j !== i) })}>
                      <X className="size-4" />
                    </Button>
                  </span>
                )
              }
            />
          ))}
          {editing && (
            <button type="button" onClick={() => setAdding(true)} className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-sm font-semibold text-muted hover:border-primary/50 hover:text-primary">
              <Plus className="size-5" aria-hidden /> Add widget
            </button>
          )}
        </div>
      )}

      <Drawer open={adding} onClose={() => setAdding(false)} title="Add a widget" description="Only data your role can see is listed." size="md">
        <div className="flex flex-col gap-5">
          {groups.map((g) => (
            <section key={g} className="flex flex-col gap-2">
              <h3 className="text-xs font-bold tracking-wider text-muted uppercase">{g}</h3>
              {sources
                .filter((s) => s.group === g)
                .map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    className="flex items-start justify-between gap-3 rounded-lg border p-3 text-left hover:border-primary/50 hover:bg-surface-muted"
                    onClick={() => {
                      setDraft({ ...draft, widgets: [...draft.widgets, { source: s.key, days: 30, size: s.type === 'table' || s.type === 'series' ? 'md' : 'sm' }] });
                      setAdding(false);
                    }}
                  >
                    <span>
                      <span className="block text-sm font-semibold">{s.label}</span>
                      <span className="block text-xs text-muted">{s.description}</span>
                    </span>
                    <StatusPill tone="grey" sub>
                      {s.type === 'kpi' ? 'KPI' : s.type === 'status' ? 'Status' : s.type === 'bars' ? 'Bars' : s.type === 'series' ? 'Chart' : 'Table'}
                    </StatusPill>
                  </button>
                ))}
            </section>
          ))}
        </div>
      </Drawer>
    </div>
  );
}
