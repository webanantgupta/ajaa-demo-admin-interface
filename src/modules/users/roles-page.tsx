import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, Lock, Minus, Pencil, Plus, Trash2, UserRound } from 'lucide-react';
import { Fragment, useState } from 'react';
import { PageSkeleton } from '@/components/data/skeleton';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Drawer } from '@/components/ui/drawer';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError, api, errorMessage } from '@/lib/api';
import type { PermissionKey } from '@/lib/types';
import { useStickyColumn } from '@/components/data/data-table';
import { cn } from '@/lib/utils';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';

type Scope = 'all' | 'own';
interface Role {
  key: string;
  id?: string;
  name: string;
  description: string;
  grants: Partial<Record<PermissionKey, Scope>>;
  builtIn: boolean;
  userCount: number;
}
interface Perm {
  key: PermissionKey;
  group: string;
  label: string;
  ownMeaning?: string;
  ownAllowed: boolean;
}
interface Draft {
  name: string;
  description: string;
  grants: Partial<Record<PermissionKey, Scope>>;
}

function Cell({ scope }: { scope: Scope | undefined }) {
  if (scope === 'all') return <Check className="mx-auto size-4 text-success" aria-label="Everything" />;
  if (scope === 'own')
    return (
      <span className="mx-auto inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" title="Only their own records">
        <UserRound className="size-3" aria-hidden /> Own
      </span>
    );
  return <Minus className="mx-auto size-4 text-muted/50" aria-label="No access" />;
}

/**
 * Roles & permissions: who may do what. Built-in roles are fixed (defined with the code); custom
 * roles are made here. Changes apply to everyone with the role on their next click.
 */
export function RolesPage() {
  const qc = useQueryClient();
  const me = useSessionStore((s) => s.me);
  const canManage = hasPermission(me, 'users.manage');
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<Role[]>('/roles') });
  const perms = useQuery({ queryKey: ['roles', 'permissions'], queryFn: () => api<Perm[]>('/roles/permissions') });
  const [editing, setEditing] = useState<Role | 'new' | null>(null);
  const sticky = useStickyColumn();
  const [draft, setDraft] = useState<Draft>({ name: '', description: '', grants: {} });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [deleting, setDeleting] = useState<Role | null>(null);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['roles'] });
    void qc.invalidateQueries({ queryKey: ['me'] });
  };
  const save = useMutation({
    mutationFn: () =>
      editing === 'new' ? api<Role>('/roles', { method: 'POST', body: draft }) : api<Role>(`/roles/${(editing as Role).id}`, { method: 'PUT', body: draft }),
    onSuccess: () => {
      toast.success(editing === 'new' ? 'Role created. Assign it from Users.' : 'Role updated. It applies to its users straight away.');
      setEditing(null);
      refresh();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.problem.errors) setErrors(Object.fromEntries(Object.entries(e.problem.errors).map(([k, v]) => [k, v[0]])));
      setErrors((x) => ({ ...x, _form: errorMessage(e) }));
    },
  });
  const remove = useMutation({
    mutationFn: (r: Role) => api(`/roles/${r.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Role deleted.');
      setDeleting(null);
      refresh();
    },
    onError: (e) => {
      setDeleting(null);
      toast.error(errorMessage(e));
    },
  });

  if (roles.isPending || perms.isPending) return <PageSkeleton cards={2} />;
  if (roles.isError || perms.isError) return <p className="py-16 text-center text-sm text-danger">{errorMessage(roles.error ?? perms.error)}</p>;
  const list = roles.data;
  const groups = [...new Set(perms.data.map((p) => p.group))];

  function open(r: Role | 'new', copyFrom?: Role) {
    setErrors({});
    const src = r === 'new' ? copyFrom : r;
    setDraft({ name: r === 'new' ? (copyFrom ? `${copyFrom.name} (copy)` : '') : r.name, description: src?.description ?? '', grants: { ...(src?.grants ?? {}) } });
    setEditing(r);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Roles & permissions"
        description="What each role may do. Built-in roles are fixed; make a custom role for anything in between. A person with several roles gets the widest access of them."
        actions={
          canManage && (
            <Button onClick={() => open('new')}>
              <Plus className="size-4" aria-hidden /> New role
            </Button>
          )
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {list.map((r) => (
          <Card key={r.key} className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="truncate font-semibold text-primary">{r.name}</h3>
              {r.builtIn ? (
                <StatusPill tone="grey" sub>
                  <Lock className="mr-1 size-3" aria-hidden /> Built-in
                </StatusPill>
              ) : (
                <StatusPill tone="brand" sub>
                  Custom
                </StatusPill>
              )}
            </div>
            <p className="text-xs text-muted">{r.description || '—'}</p>
            <p className="mt-auto text-xs text-muted">
              {r.userCount} active user{r.userCount === 1 ? '' : 's'} · {Object.keys(r.grants).length} permissions
            </p>
            {canManage && (
              <div className="flex gap-1.5">
                {r.builtIn ? (
                  <Button size="sm" variant="outline" onClick={() => open('new', r)}>
                    Copy as custom
                  </Button>
                ) : (
                  <>
                    <Button size="sm" variant="outline" onClick={() => open(r)}>
                      <Pencil className="size-3.5" aria-hidden /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" className="text-danger" onClick={() => setDeleting(r)}>
                      <Trash2 className="size-3.5" aria-hidden />
                    </Button>
                  </>
                )}
              </div>
            )}
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="relative overflow-x-auto p-0" onScroll={sticky.onScroll}>
          <table className="w-full min-w-[760px] text-sm">
            <thead className="sticky top-0 bg-surface">
              <tr className="border-b">
                <th className={cn('min-w-48 px-4 py-3 text-left font-semibold', sticky.head({ bg: 'bg-surface' }), 'left-0')}>Permission</th>
                {list.map((r) => (
                  <th key={r.key} className="px-2 py-3 text-center text-xs font-semibold">
                    {r.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <Fragment key={g}>
                  <tr className="bg-surface-muted/60">
                    <td colSpan={list.length + 1} className="px-4 py-1.5 text-[11px] font-bold tracking-wider text-muted uppercase">
                      {/* Stays readable at the left edge while the role columns scroll. */}
                      <span className="sticky left-4">{g}</span>
                    </td>
                  </tr>
                  {perms.data
                    .filter((p) => p.group === g)
                    .map((p) => (
                      <tr key={p.key} className="group border-b last:border-0">
                        <td className={cn('px-4 py-2', sticky.body({ bg: 'bg-surface' }), 'left-0')}>
                          {p.label}
                          {p.ownMeaning && <span className="block text-[11px] text-muted">Own = {p.ownMeaning}</span>}
                        </td>
                        {list.map((r) => (
                          <td key={r.key} className="px-2 py-2 text-center">
                            <Cell scope={r.grants[p.key]} />
                          </td>
                        ))}
                      </tr>
                    ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Drawer
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'New custom role' : `Edit ${draft.name}`}
        description="Choose, for each permission, no access, only the person’s own records, or everything."
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />} {editing === 'new' ? 'Create role' : 'Save'}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <FormError message={errors._form} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" required error={errors.name}>
              <Input value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Description" error={errors.description}>
              <Input value={draft.description} maxLength={200} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </Field>
          </div>
          {errors.grants && <p className="text-sm text-danger">{errors.grants}</p>}
          {groups.map((g) => (
            <fieldset key={g} className="flex flex-col gap-1.5">
              <legend className="mb-1 text-xs font-bold tracking-wider text-muted uppercase">{g}</legend>
              {perms.data
                .filter((p) => p.group === g)
                .map((p) => {
                  const v = draft.grants[p.key];
                  const opt = (scope: Scope | undefined, text: string, disabled = false) => (
                    <button
                      type="button"
                      disabled={disabled}
                      aria-pressed={v === scope}
                      onClick={() => {
                        const grants = { ...draft.grants };
                        if (scope) grants[p.key] = scope;
                        else delete grants[p.key];
                        setDraft({ ...draft, grants });
                      }}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-xs font-semibold disabled:opacity-30',
                        v === scope ? 'bg-primary text-primary-foreground' : 'text-muted hover:bg-surface-muted',
                      )}
                    >
                      {text}
                    </button>
                  );
                  return (
                    <div key={p.key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2">
                      <span className="text-sm">
                        {p.label}
                        {p.ownMeaning && <span className="block text-[11px] text-muted">Own = {p.ownMeaning}</span>}
                      </span>
                      <span className="flex gap-1 rounded-lg border p-0.5" role="group" aria-label={p.label}>
                        {opt(undefined, 'None')}
                        {opt('own', 'Own', !p.ownAllowed)}
                        {opt('all', 'All')}
                      </span>
                    </div>
                  );
                })}
            </fieldset>
          ))}
        </div>
      </Drawer>

      <ConfirmDialog open={deleting !== null} title={`Delete “${deleting?.name}”?`} confirmLabel="Delete" danger pending={remove.isPending} onCancel={() => setDeleting(null)} onConfirm={() => deleting && remove.mutate(deleting)}>
        Only possible when nobody has the role.
      </ConfirmDialog>
    </div>
  );
}
