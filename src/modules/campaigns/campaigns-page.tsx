import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Copy, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { CellText } from '@/components/data/cell-text';
import { DataTable, type Column } from '@/components/data/data-table';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { RowActionsMenu } from '@/components/data/row-actions-menu';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Drawer } from '@/components/ui/drawer';
import { Field, FormError } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { ApiError, api, errorMessage } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { useListParams } from '@/lib/list-params';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';
import { duration } from '../insights/widgets';

interface Results {
  sessions: number;
  visitors: number;
  bounceRate: number;
  avgSessionSeconds: number;
  contactClicks: number;
  enquiriesSent: number;
  leads: number;
  leadsWon: number;
  conversionRate: number;
}

interface Campaign {
  id: string;
  name: string;
  utmCampaign: string;
  utmSource: string;
  utmMedium: string;
  utmContent: string | null;
  utmTerm: string | null;
  landingPath: string;
  notes: string | null;
  startsOn: string | null;
  endsOn: string | null;
  archived: boolean;
  link: string;
  createdBy: { fullName: string } | null;
  results: Results;
}

interface Form {
  name: string;
  utmCampaign: string;
  utmSource: string;
  utmMedium: string;
  utmContent: string;
  utmTerm: string;
  landingPath: string;
  notes: string;
  startsOn: string;
  endsOn: string;
}

const EMPTY: Form = { name: '', utmCampaign: '', utmSource: '', utmMedium: '', utmContent: '', utmTerm: '', landingPath: '/', notes: '', startsOn: '', endsOn: '' };
const PERIODS = [
  { key: '7', label: '7 days' },
  { key: '30', label: '30 days' },
  { key: '90', label: '90 days' },
  { key: '365', label: '12 months' },
];
/** Common source / medium pairs, so the same channel is always tagged the same way. */
const PRESETS = [
  { label: 'Facebook / Instagram ads', utmSource: 'facebook', utmMedium: 'paid_social' },
  { label: 'Google Ads', utmSource: 'google', utmMedium: 'cpc' },
  { label: 'LinkedIn post', utmSource: 'linkedin', utmMedium: 'social' },
  { label: 'WhatsApp broadcast', utmSource: 'whatsapp', utmMedium: 'message' },
  { label: 'Email newsletter', utmSource: 'newsletter', utmMedium: 'email' },
  { label: 'Partner / reseller', utmSource: 'partner', utmMedium: 'referral' },
];

const slug = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Link copied.');
  } catch {
    toast.error('Copying was blocked by the browser. Select the link and copy it by hand.');
  }
}

/**
 * Campaigns: one tagged link per channel, so visits, calls and leads line up by campaign. Results
 * come from website analytics (visits that arrived through the link) and leads (enquiries carrying
 * the campaign).
 */
export function CampaignsPage() {
  const qc = useQueryClient();
  const me = useSessionStore((s) => s.me);
  const canManage = hasPermission(me, 'campaigns.manage');
  const lp = useListParams();
  const status = lp.params.get('status') ?? 'active';
  const days = lp.params.get('days') ?? '30';

  const list = useQuery({
    queryKey: ['campaigns', status, days, lp.q],
    queryFn: () => api<{ items: Campaign[]; counts: { all: number; active: number; archived: number } }>('/campaigns', { query: { status, days, q: lp.q || undefined } }),
    placeholderData: keepPreviousData,
  });

  const [editing, setEditing] = useState<Campaign | 'new' | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<Campaign | null>(null);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  function open(c: Campaign | 'new') {
    setErrors({});
    setEditing(c);
    setForm(
      c === 'new'
        ? EMPTY
        : { name: c.name, utmCampaign: c.utmCampaign, utmSource: c.utmSource, utmMedium: c.utmMedium, utmContent: c.utmContent ?? '', utmTerm: c.utmTerm ?? '', landingPath: c.landingPath, notes: c.notes ?? '', startsOn: c.startsOn ?? '', endsOn: c.endsOn ?? '' },
    );
  }

  const refresh = () => void qc.invalidateQueries({ queryKey: ['campaigns'] });
  const save = useMutation({
    mutationFn: () => {
      const body = { name: form.name, utmSource: form.utmSource, utmMedium: form.utmMedium, utmContent: form.utmContent, utmTerm: form.utmTerm, landingPath: form.landingPath || '/', notes: form.notes, startsOn: form.startsOn, endsOn: form.endsOn };
      return editing === 'new'
        ? api<Campaign>('/campaigns', { method: 'POST', body: { ...body, utmCampaign: form.utmCampaign || undefined } })
        : api<Campaign>(`/campaigns/${(editing as Campaign).id}`, { method: 'PATCH', body });
    },
    onSuccess: (c) => {
      toast.success(editing === 'new' ? 'Campaign created. Copy its link from the list.' : 'Campaign saved.');
      setEditing(null);
      refresh();
      if (editing === 'new') void copy(c.link);
    },
    onError: (e) => {
      const fieldErrors = e instanceof ApiError && e.problem.errors ? Object.fromEntries(Object.entries(e.problem.errors).map(([k, v]) => [k, v[0]!])) : {};
      setErrors({ ...fieldErrors, _form: errorMessage(e) });
    },
  });
  const archive = useMutation({
    mutationFn: (c: Campaign) => api<Campaign>(`/campaigns/${c.id}/${c.archived ? 'restore' : 'archive'}`, { method: 'POST' }),
    onSuccess: (c) => {
      toast.success(c.archived ? 'Campaign archived.' : 'Campaign restored.');
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (c: Campaign) => api(`/campaigns/${c.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Campaign deleted. Its visits and leads stay in analytics and Leads.');
      setDeleting(null);
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  // The link exactly as the API builds it (preview while typing).
  const previewCampaign = editing === 'new' ? form.utmCampaign || slug(form.name) : form.utmCampaign;
  const preview = (() => {
    const q = new URLSearchParams({ utm_source: form.utmSource.toLowerCase(), utm_medium: form.utmMedium.toLowerCase(), utm_campaign: previewCampaign });
    if (form.utmContent) q.set('utm_content', form.utmContent.toLowerCase());
    if (form.utmTerm) q.set('utm_term', form.utmTerm.toLowerCase());
    const origin = list.data?.items[0]?.link ? new URL(list.data.items[0].link).origin : BRAND.website;
    return `${origin}${form.landingPath || '/'}?${q.toString()}`;
  })();

  const columns: Column<Campaign>[] = [
    {
      id: 'name',
      header: 'Campaign',
      cell: (c) => (
        <div className="flex min-w-0 flex-col">
          <button type="button" className="text-left font-semibold text-primary hover:underline disabled:no-underline" onClick={() => open(c)} disabled={!canManage}>
            <CellText value={c.name} limit="title" />
          </button>
          <span className="font-mono text-xs text-muted">{c.utmCampaign}</span>
        </div>
      ),
      csv: (c) => c.name,
    },
    {
      id: 'channel',
      header: 'Source / medium',
      cell: (c) => <span className="text-sm whitespace-nowrap">{c.utmSource} / {c.utmMedium}</span>,
      csv: (c) => `${c.utmSource} / ${c.utmMedium}`,
    },
    { id: 'landing', header: 'Opens', cell: (c) => <span className="font-mono text-xs">{c.landingPath}</span>, csv: (c) => c.landingPath },
    { id: 'visits', header: 'Visits', align: 'right', cell: (c) => <span className="tabular-nums">{c.results.sessions.toLocaleString()}</span>, csv: (c) => c.results.sessions },
    { id: 'bounce', header: 'Bounce', align: 'right', cell: (c) => <span className="tabular-nums">{c.results.sessions ? `${c.results.bounceRate}%` : '—'}</span>, csv: (c) => c.results.bounceRate },
    { id: 'length', header: 'Avg. visit', align: 'right', cell: (c) => <span className="tabular-nums">{c.results.sessions ? duration(c.results.avgSessionSeconds) : '—'}</span>, csv: (c) => c.results.avgSessionSeconds },
    { id: 'contact', header: 'Calls & WhatsApp', align: 'right', cell: (c) => <span className="tabular-nums">{c.results.contactClicks}</span>, csv: (c) => c.results.contactClicks },
    { id: 'messages', header: 'Enquiries', align: 'right', cell: (c) => <span className="tabular-nums">{c.results.enquiriesSent}</span>, csv: (c) => c.results.enquiriesSent },
    { id: 'leads', header: 'Leads', align: 'right', cell: (c) => <span className="font-semibold tabular-nums">{c.results.leads}</span>, csv: (c) => c.results.leads },
    { id: 'won', header: 'Won', align: 'right', cell: (c) => <span className="tabular-nums">{c.results.leadsWon}</span>, csv: (c) => c.results.leadsWon },
    {
      id: 'conversion',
      header: 'Conversion',
      align: 'right',
      cell: (c) => <span className={c.results.conversionRate >= 5 ? 'font-semibold text-success tabular-nums' : 'tabular-nums'}>{c.results.sessions ? `${c.results.conversionRate}%` : '—'}</span>,
      csv: (c) => c.results.conversionRate,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (c) => {
        const today = new Date().toISOString().slice(0, 10);
        if (c.archived) return <StatusPill tone="grey">Archived</StatusPill>;
        if (c.endsOn && c.endsOn < today) return <StatusPill tone="amber">Ended</StatusPill>;
        if (c.startsOn && c.startsOn > today) return <StatusPill tone="blue">Scheduled</StatusPill>;
        return <StatusPill tone="green">Running</StatusPill>;
      },
    },
    { id: 'link', header: 'Link', exportOnly: true, cell: () => null, csv: (c) => c.link },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Campaigns"
        description="One tagged link per channel. Visits, calls and leads from each link are counted here, from website analytics and Leads."
        actions={
          canManage && (
            <Button onClick={() => open('new')}>
              <Plus className="size-4" aria-hidden /> New campaign
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <FilterCapsules
          label="Filter campaigns by status"
          active={status}
          onSelect={(k) => lp.update({ status: k === 'active' ? null : k })}
          items={[
            { key: 'active', label: 'Active', count: list.data?.counts.active },
            { key: 'archived', label: 'Archived', count: list.data?.counts.archived },
            { key: 'all', label: 'All', count: list.data?.counts.all },
          ]}
        />
        <FilterCapsules label="Results period" active={days} onSelect={(k) => lp.update({ days: k === '30' ? null : k })} items={PERIODS.map((p) => ({ ...p, count: undefined }))} />
      </div>
      <DataTable
        stickyFirstColumn
        key={`${status}-${days}`}
        rows={list.data?.items ?? []}
        columns={columns}
        rowKey={(c) => c.id}
        loading={list.isFetching}
        entriesLabel="campaigns"
        emptyMessage={status === 'archived' ? 'No archived campaigns.' : 'No campaigns yet. Create one to get a tagged link for an ad, post or message.'}
        minWidth={1180}
        search={{ value: lp.search, onChange: lp.setSearch, placeholder: 'Search name or utm_campaign' }}
        exportFile="campaigns"
        rowActions={(c) => (
          <RowActionsMenu
            label={`Actions for ${c.name}`}
            actions={[
              { label: 'Copy link', icon: Copy, onSelect: () => void copy(c.link) },
              { label: 'Edit', icon: Pencil, onSelect: () => open(c), hidden: !canManage },
              { label: c.archived ? 'Restore' : 'Archive', icon: c.archived ? ArchiveRestore : Archive, onSelect: () => archive.mutate(c), hidden: !canManage },
              { label: 'Delete', icon: Trash2, onSelect: () => setDeleting(c), danger: true, hidden: !canManage || !c.archived },
            ]}
          />
        )}
      />

      <Drawer
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'New campaign' : `Edit ${form.name}`}
        description="Use the same source and medium for the same channel every time, so results add up."
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {editing === 'new' ? 'Create and copy link' : 'Save'}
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
          <Field label="Name" required error={errors.name}>
            <Input value={form.name} maxLength={120} onChange={(e) => set('name')(e.target.value)} placeholder="Diwali offer 2026" />
          </Field>
          {editing === 'new' ? (
            <Field label="utm_campaign" error={errors.utmCampaign} hint={`Left empty: ${slug(form.name) || 'made from the name'}. It cannot change later: shared links carry it.`}>
              <Input value={form.utmCampaign} maxLength={60} className="font-mono" onChange={(e) => set('utmCampaign')(e.target.value.toLowerCase())} placeholder={slug(form.name)} />
            </Field>
          ) : (
            <Field label="utm_campaign" hint="Fixed: links already shared carry it.">
              <Input value={form.utmCampaign} readOnly className="font-mono" />
            </Field>
          )}
          <div>
            <p className="mb-1.5 text-sm font-medium">Channel</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, utmSource: p.utmSource, utmMedium: p.utmMedium }))}
                  className="rounded-full border px-2.5 py-1 text-xs hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Source (utm_source)" required error={errors.utmSource}>
              <Input value={form.utmSource} maxLength={60} className="font-mono" onChange={(e) => set('utmSource')(e.target.value)} placeholder="facebook" />
            </Field>
            <Field label="Medium (utm_medium)" required error={errors.utmMedium}>
              <Input value={form.utmMedium} maxLength={60} className="font-mono" onChange={(e) => set('utmMedium')(e.target.value)} placeholder="paid_social" />
            </Field>
            <Field label="Content (utm_content)" error={errors.utmContent} hint="Optional: which ad or banner.">
              <Input value={form.utmContent} maxLength={60} className="font-mono" onChange={(e) => set('utmContent')(e.target.value)} placeholder="banner-a" />
            </Field>
            <Field label="Term (utm_term)" error={errors.utmTerm} hint="Optional: the paid keyword.">
              <Input value={form.utmTerm} maxLength={60} className="font-mono" onChange={(e) => set('utmTerm')(e.target.value)} />
            </Field>
          </div>
          <Field label="Opens page" required error={errors.landingPath} hint="A page on the website, e.g. / or /properties or /property/gomti-greens.">
            <Input value={form.landingPath} maxLength={200} className="font-mono" onChange={(e) => set('landingPath')(e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts" error={errors.startsOn}>
              <Input type="date" value={form.startsOn} onChange={(e) => set('startsOn')(e.target.value)} />
            </Field>
            <Field label="Ends" error={errors.endsOn}>
              <Input type="date" value={form.endsOn} onChange={(e) => set('endsOn')(e.target.value)} />
            </Field>
          </div>
          <Field label="Notes" error={errors.notes}>
            <Textarea rows={3} maxLength={1000} value={form.notes} onChange={(e) => set('notes')(e.target.value)} placeholder="Budget, audience, where it runs…" />
          </Field>
          <div className="rounded-lg border bg-surface-muted/40 p-3">
            <p className="text-xs font-semibold text-muted">Link</p>
            <p className="mt-1 font-mono text-xs break-all">{preview}</p>
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.name ?? 'campaign'}?`}
        danger
        confirmLabel="Delete"
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
        onCancel={() => setDeleting(null)}
      >
        The campaign and its link settings are removed. Visits and leads it brought stay in analytics and Leads; links already shared keep working.
      </ConfirmDialog>
    </div>
  );
}
