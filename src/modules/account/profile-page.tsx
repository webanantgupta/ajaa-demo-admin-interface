import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, History, Loader2, Lock, Pencil, ShieldCheck, UserRound } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { PageSkeleton } from '@/components/data/skeleton';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Drawer } from '@/components/ui/drawer';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { USER_RULES } from '@/config/forms';
import { ApiError, api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { MeResponse } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';

interface Profile {
  id: string;
  email: string;
  fullName: string;
  jobTitle: string | null;
  phone: string | null;
  employeeCode: string | null;
  roles: string[];
  status: string;
  createdAt: string;
  lastLoginAt: string | null;
}

interface HistoryItem {
  id: string;
  action: 'user.created' | 'user.updated' | 'user.profile_updated' | 'auth.alerts_changed';
  summary: string;
  by: { id: string; fullName: string; email: string } | null;
  self: boolean;
  changes: { field: string; label: string; from: unknown; to: unknown }[];
  createdAt: string;
}

type Form = { fullName: string; jobTitle: string; phone: string };
const toForm = (p: Profile): Form => ({ fullName: p.fullName, jobTitle: p.jobTitle ?? '', phone: p.phone ?? '' });

/**
 * Every user's own profile: a details page, an "Edit profile" drawer for the fields they may
 * change, and the recent changes to their account. Email (the sign-in identity), employee code
 * and roles are set by an administrator.
 */
export function ProfilePage() {
  const profile = useQuery({ queryKey: ['me', 'profile'], queryFn: () => api<Profile>('/me/profile') });
  const [editing, setEditing] = useState(false);
  if (profile.isPending) return <PageSkeleton cards={2} />;
  if (profile.isError) return <p className="py-16 text-center text-sm text-danger">{errorMessage(profile.error)}</p>;
  const p = profile.data;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <PageHeader
        title="My profile"
        description="How you appear to colleagues in the admin."
        actions={
          <Button onClick={() => setEditing(true)}>
            <Pencil className="size-4" aria-hidden /> Edit profile
          </Button>
        }
      />
      <ProfileSummary p={p} />
      <ProfileDetails p={p} />
      <RecentChanges />
      <EditProfileDrawer p={p} open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase() || '?';
}

function useRoleNames(p: Profile): string[] {
  const me = useSessionStore((s) => s.me);
  return me?.roles.map((r) => r.name) ?? p.roles;
}

function ProfileSummary({ p }: { p: Profile }) {
  const roles = useRoleNames(p);
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center">
        <span className="grid size-16 shrink-0 place-items-center rounded-full bg-primary text-xl font-semibold text-primary-foreground" aria-hidden>
          {initials(p.fullName)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold">{p.fullName}</h2>
          <p className="truncate text-sm text-muted">
            {p.jobTitle || 'No job title'} · {p.email}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <StatusPill tone={p.status === 'active' ? 'green' : 'grey'}>{p.status === 'active' ? 'Active' : p.status}</StatusPill>
            {roles.map((r) => (
              <StatusPill key={r} tone="brand">
                {r}
              </StatusPill>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function Detail({ label, children, locked }: { label: string; children: ReactNode; locked?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="flex items-center gap-1 text-xs font-medium tracking-wide text-muted uppercase">
        {label}
        {locked && <Lock className="size-3" aria-label="Set by an administrator" />}
      </dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

function ProfileDetails({ p }: { p: Profile }) {
  const roles = useRoleNames(p);
  const empty = <span className="text-muted">Not set</span>;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserRound className="size-4 text-muted" aria-hidden /> Your details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail label="Full name">{p.fullName}</Detail>
            <Detail label="Job title">{p.jobTitle || empty}</Detail>
            <Detail label="Phone">{p.phone || empty}</Detail>
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-muted" aria-hidden /> Account
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail label="Email" locked>
              {p.email}
            </Detail>
            <Detail label="Employee code" locked>
              {p.employeeCode || empty}
            </Detail>
            <Detail label="Roles" locked>
              {roles.join(', ')}
            </Detail>
            <Detail label="Member since">{formatDateTime(p.createdAt)}</Detail>
            <Detail label="Last sign-in">{formatDateTime(p.lastLoginAt)}</Detail>
          </dl>
          <p className="text-xs text-muted">
            Fields marked <Lock className="inline size-3" aria-hidden /> are set by an administrator.{' '}
            <Link to="/account/sessions" className="font-medium text-primary hover:underline">
              My sessions & security
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function EditProfileDrawer({ p, open, onClose }: { p: Profile; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const me = useSessionStore((s) => s.me);
  const setMe = useSessionStore((s) => s.setMe);
  const [form, setForm] = useState<Form>(() => toForm(p));
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  // Each opening starts from the saved values (reset during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setForm(toForm(p));
      setErrors({});
    }
  }
  const initial = toForm(p);
  const dirty = (Object.keys(form) as (keyof Form)[]).some((k) => form[k].trim() !== initial[k]);

  const save = useMutation({
    mutationFn: () => api<Profile>('/me/profile', { method: 'PATCH', body: form }),
    onSuccess: (updated) => {
      qc.setQueryData(['me', 'profile'], updated);
      void qc.invalidateQueries({ queryKey: ['me', 'profile-history'] });
      // The header shows the name: keep the session copy in step.
      if (me) setMe({ ...me, user: { ...me.user, fullName: updated.fullName } } as MeResponse);
      toast.success('Profile saved.');
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.problem.errors) setErrors(Object.fromEntries(Object.entries(e.problem.errors).map(([k, v]) => [k, v[0]])));
      else setErrors({ _form: errorMessage(e) });
      toast.error(errorMessage(e));
    },
  });
  const submit = () => {
    if (dirty) save.mutate();
    else onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Edit profile"
      description="Your name, job title and phone. Email and roles are changed by an administrator."
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={save.isPending || !dirty}>
            {save.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />} Save changes
          </Button>
        </div>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          submit();
        }}
      >
        <FormError message={errors._form} />
        <Field label="Full name" required error={errors.fullName}>
          <Input rule={USER_RULES.fullName} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} autoComplete="name" />
        </Field>
        <Field label="Job title" error={errors.jobTitle}>
          <Input rule={USER_RULES.jobTitle} value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} />
        </Field>
        <Field label="Phone" error={errors.phone}>
          <Input rule={USER_RULES.phone} type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" placeholder="+91 98765 43210" />
        </Field>
        <Field label="Email" hint="Your sign-in address. Ask an administrator to change it.">
          <Input value={p.email} readOnly aria-readonly />
        </Field>
        {/* Enter submits. */}
        <button type="submit" hidden />
      </form>
    </Drawer>
  );
}

function show(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (Array.isArray(v)) return v.join(', ') || '—';
  if (typeof v === 'boolean') return v ? 'On' : 'Off';
  return String(v);
}

const TITLES: Record<HistoryItem['action'], string> = {
  'user.created': 'Account created',
  'user.updated': 'Account updated',
  'user.profile_updated': 'Profile updated',
  'auth.alerts_changed': 'Sign-in alerts changed',
};

function RecentChanges() {
  const history = useQuery({
    queryKey: ['me', 'profile-history'],
    queryFn: () => api<{ items: HistoryItem[] }>('/me/profile/history', { query: { limit: 20 } }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="size-4 text-muted" aria-hidden /> Recent changes
        </CardTitle>
      </CardHeader>
      <CardContent>
        {history.isPending ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : history.isError ? (
          <p className="text-sm text-danger">{errorMessage(history.error)}</p>
        ) : history.data.items.length === 0 ? (
          <p className="text-sm text-muted">No changes yet.</p>
        ) : (
          <ol className="relative flex flex-col gap-5 border-l pl-5">
            {history.data.items.map((h) => (
              <li key={h.id} className="relative">
                <span
                  className={cn('absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full ring-4 ring-surface', h.self ? 'bg-primary' : 'bg-amber-500')}
                  aria-hidden
                />
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="text-sm font-medium">{TITLES[h.action] ?? h.summary}</p>
                  <time className="text-xs text-muted" dateTime={h.createdAt}>
                    {formatDateTime(h.createdAt)}
                  </time>
                </div>
                <p className="text-xs text-muted">{h.self ? 'By you' : h.by ? `By ${h.by.fullName} (administrator)` : 'By the system'}</p>
                {h.changes.length > 0 ? (
                  <ul className="mt-2 flex flex-col gap-1 rounded-lg border bg-surface-muted/50 p-2.5 text-sm">
                    {h.changes.map((c) => (
                      <li key={c.field} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2">
                        <span className="text-muted">{c.label}</span>
                        <span className="flex flex-wrap items-center gap-1.5 break-words">
                          <span className="text-muted line-through">{show(c.from)}</span>
                          <ArrowRight className="size-3.5 shrink-0 text-muted" aria-label="changed to" />
                          <span className="font-medium">{show(c.to)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm">{h.summary}</p>
                )}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
