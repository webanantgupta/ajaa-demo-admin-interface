import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, MailPlus, Pencil, Plus, UserCheck, UserX } from 'lucide-react';
import { useState } from 'react';
import { CellText } from '@/components/data/cell-text';
import { DataTable, type Column } from '@/components/data/data-table';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { RowActionsMenu } from '@/components/data/row-actions-menu';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { USER_RULES } from '@/config/forms';
import { ApiError, api, errorMessage } from '@/lib/api';
import { formatDateTime, formatListDate } from '@/lib/format';
import { useListParams } from '@/lib/list-params';
import type { AdminUser, Paginated, RoleInfo } from '@/lib/types';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';

interface UserList extends Paginated<AdminUser> {
  counts: { all: number; active: number; disabled: number };
}

interface FormState {
  email: string;
  fullName: string;
  jobTitle: string;
  employeeCode: string;
  phone: string;
  roles: string[];
}
const EMPTY: FormState = { email: '', fullName: '', jobTitle: '', employeeCode: '', phone: '', roles: [] };

/** Admin accounts: who can sign in and what each role may do. */
export function UsersPage() {
  const me = useSessionStore((s) => s.me);
  const canManage = hasPermission(me, 'users.manage');
  const qc = useQueryClient();
  const lp = useListParams(25);
  const status = lp.params.get('status') ?? 'all';
  const [editing, setEditing] = useState<AdminUser | 'new' | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const users = useQuery({
    queryKey: ['users', lp.q, status, lp.page, lp.pageSize],
    queryFn: () =>
      api<UserList>('/users', { query: { q: lp.q || undefined, status: status === 'all' ? undefined : status, page: lp.page, pageSize: lp.pageSize } }),
    placeholderData: keepPreviousData,
  });
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<RoleInfo[]>('/roles') });
  const roleName = (key: string) => roles.data?.find((r) => r.key === key)?.name ?? key;

  const save = useMutation({
    mutationFn: () => {
      const body = { fullName: form.fullName, roles: form.roles, jobTitle: form.jobTitle, employeeCode: form.employeeCode, phone: form.phone };
      return editing === 'new'
        ? api<AdminUser>('/users', { method: 'POST', body: { ...body, email: form.email } })
        : api<AdminUser>(`/users/${(editing as AdminUser).id}`, { method: 'PATCH', body });
    },
    onSuccess: () => {
      toast.success(editing === 'new' ? 'User added. They have been emailed a one-click sign-in link.' : 'User updated.');
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => {
      if (e instanceof ApiError && e.problem.errors) {
        setErrors(Object.fromEntries(Object.entries(e.problem.errors).map(([k, v]) => [k, v[0]])));
      }
      setErrors((x) => ({ ...x, _form: errorMessage(e) }));
    },
  });
  const resend = useMutation({
    mutationFn: (u: AdminUser) => api(`/users/${u.id}/resend-invite`, { method: 'POST' }),
    onSuccess: () => toast.success('Welcome email sent again with a new sign-in link.'),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const setStatus = useMutation({
    mutationFn: (u: AdminUser) => api(`/users/${u.id}`, { method: 'PATCH', body: { status: u.status === 'active' ? 'disabled' : 'active' } }),
    onSuccess: () => {
      toast.success('User updated.');
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  function open(u: AdminUser | 'new') {
    setErrors({});
    setForm(u === 'new' ? EMPTY : { email: u.email, fullName: u.fullName, jobTitle: u.jobTitle ?? '', employeeCode: u.employeeCode ?? '', phone: u.phone ?? '', roles: u.roles });
    setEditing(u);
  }

  const columns: Column<AdminUser>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: (u) => (
        <div className="flex flex-col">
          <span className="font-semibold">
            <CellText value={u.fullName} limit="name" />
          </span>
          <span className="text-xs text-muted">
            <CellText value={u.email} limit="email" />
          </span>
        </div>
      ),
    },
    { id: 'title', header: 'Job title', cell: (u) => <CellText value={u.jobTitle} limit="label" /> },
    {
      id: 'roles',
      header: 'Roles',
      cell: (u) => (
        <div className="flex flex-wrap gap-1">
          {u.roles.map((r) => (
            <StatusPill key={r} tone="brand" sub>
              {roleName(r)}
            </StatusPill>
          ))}
        </div>
      ),
    },
    { id: 'last', header: 'Last sign-in', cell: (u) => <span className="text-sm" title={formatDateTime(u.lastLoginAt)}>{formatListDate(u.lastLoginAt)}</span> },
    { id: 'status', header: 'Status', cell: (u) => <StatusPill tone={u.status === 'active' ? 'green' : 'grey'}>{u.status === 'active' ? 'Active' : 'Disabled'}</StatusPill> },
  ];

  const data = users.data;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Users"
        description="People who can sign in to this admin, and their roles."
        actions={
          canManage && (
            <Button onClick={() => open('new')}>
              <Plus className="size-4" aria-hidden /> Add user
            </Button>
          )
        }
      />
      <FilterCapsules
        label="Filter users by status"
        loading={!data}
        active={status}
        onSelect={(k) => lp.update({ status: k === 'all' ? null : k })}
        items={[
          { key: 'all', label: 'All', count: data?.counts.all },
          { key: 'active', label: 'Active', count: data?.counts.active },
          { key: 'disabled', label: 'Disabled', count: data?.counts.disabled },
        ]}
      />
      <DataTable
        stickyFirstColumn
        rows={data?.items ?? []}
        columns={columns}
        rowKey={(u) => u.id}
        loading={users.isFetching}
        entriesLabel="users"
        search={{ value: lp.search, onChange: lp.setSearch, placeholder: 'Search name or email' }}
        paging={{ page: lp.page, pageSize: lp.pageSize, total: data?.total ?? 0, onPageChange: (page) => lp.update({ page }), onPageSizeChange: (size) => lp.update({ size }) }}
        rowActions={
          canManage
            ? (u) => (
                <RowActionsMenu
                  label={`Actions for ${u.fullName}`}
                  actions={[
                    { label: 'Edit', icon: Pencil, onSelect: () => open(u) },
                    { label: 'Resend welcome email', icon: MailPlus, hidden: u.status !== 'active', onSelect: () => resend.mutate(u) },
                    u.status === 'active'
                      ? { label: 'Disable', icon: UserX, danger: true, hidden: u.id === me?.user.id, onSelect: () => setStatus.mutate(u) }
                      : { label: 'Re-activate', icon: UserCheck, onSelect: () => setStatus.mutate(u) },
                  ]}
                />
              )
            : undefined
        }
      />


      <Drawer
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add user' : 'Edit user'}
        description={editing === 'new' ? 'They sign in with this email; we email them a code each time.' : undefined}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {editing === 'new' ? 'Add user' : 'Save'}
            </Button>
          </div>
        }
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <FormError message={errors._form} />
          <Field label="Work email" required error={errors.email}>
            <Input rule={USER_RULES.email} type="email" value={form.email} disabled={editing !== 'new'} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="Full name" required error={errors.fullName}>
            <Input rule={USER_RULES.fullName} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Job title" error={errors.jobTitle}>
              <Input rule={USER_RULES.jobTitle} value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} />
            </Field>
            <Field label="Employee code" error={errors.employeeCode}>
              <Input rule={USER_RULES.employeeCode} value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} />
            </Field>
          </div>
          <Field label="Phone" error={errors.phone}>
            <Input rule={USER_RULES.phone} type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">
              Roles <span className="text-danger">*</span>
            </legend>
            {(roles.data ?? []).map((r) => (
              <label key={r.key} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 hover:bg-surface-muted">
                <input
                  type="checkbox"
                  className="mt-1 accent-[var(--primary)]"
                  checked={form.roles.includes(r.key)}
                  onChange={(e) => setForm({ ...form, roles: e.target.checked ? [...form.roles, r.key] : form.roles.filter((x) => x !== r.key) })}
                />
                <span>
                  <span className="block text-sm font-semibold">{r.name}</span>
                  <span className="block text-xs text-muted">{r.description}</span>
                </span>
              </label>
            ))}
            {errors.roles && <p className="text-sm text-danger">{errors.roles}</p>}
          </fieldset>
        </form>
      </Drawer>
    </div>
  );
}
