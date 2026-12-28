import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleAlert, CircleCheck, CircleHelp, Loader2, PlugZap, RotateCw, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { PageSkeleton } from '@/components/data/skeleton';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { CRM_RULES } from '@/config/forms';
import { ApiError, api, errorMessage } from '@/lib/api';
import { formatDateTime, formatListDate } from '@/lib/format';
import type { CrmConnection, CrmView } from '@/lib/types';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast-store';
import { useTransferLeads } from './use-transfer-leads';

const DAY_MS = 86_400_000;

/** Automation → CRM transfer: connect Ajaa Realty Solution, see its health, send leads now or every day. */
export function CrmPage() {
  const qc = useQueryClient();
  // After starting a transfer, keep looking for a while: it may not have begun yet.
  const [watchUntil, setWatchUntil] = useState(0);
  const crm = useQuery({
    queryKey: ['crm'],
    queryFn: () => api<CrmView>('/automation/crm'),
    refetchInterval: (q) => ((q.state.data?.connected && q.state.data.running) || Date.now() < watchUntil ? 3000 : false),
  });
  const test = useMutation({
    mutationFn: () => api<CrmConnection>('/automation/crm/test', { method: 'POST' }),
    onSuccess: (d) => {
      qc.setQueryData(['crm'], d);
      if (d.health.ok) toast.success('The connection works.');
      else toast.error('The connection does not work. See the reason below.');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const transfer = useTransferLeads(() => setWatchUntil(Date.now() + 20_000));

  if (crm.isPending) return <PageSkeleton cards={2} />;
  if (!crm.data) return <div className="py-16 text-center text-sm text-muted">{errorMessage(crm.error)}</div>;
  const c = crm.data;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="CRM transfer"
        description="Sends website sales leads to Ajaa Realty Solution. Job applications and spam are never sent."
        actions={
          c.connected && (
            <Button variant="outline" onClick={() => test.mutate()} disabled={test.isPending}>
              {test.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <PlugZap className="size-4" aria-hidden />}
              Test connection
            </Button>
          )
        }
      />
      {c.connected && (
        <div className="grid gap-5 lg:grid-cols-2">
          <HealthCard c={c} />
          <TransferCard c={c} pending={transfer.isPending} onTransfer={(scope) => transfer.mutate({ scope })} />
        </div>
      )}
      {/* Remounted once connected, so the fields start from what was saved. */}
      <SettingsForm key={String(c.connected)} c={c} />
    </div>
  );
}

function HealthCard({ c }: { c: CrmConnection }) {
  const { ok, message, checkedAt } = c.health;
  const Icon = ok === null ? CircleHelp : ok ? CircleCheck : CircleAlert;
  const daysLeft = c.tokenExpiresOn ? Math.ceil((new Date(c.tokenExpiresOn).getTime() - Date.now()) / DAY_MS) : null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Connection health</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <div className="flex items-start gap-3">
          <span className={cn('grid size-10 shrink-0 place-items-center rounded-full', ok ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : ok === null ? 'bg-surface-muted text-muted' : 'bg-danger/10 text-danger')}>
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone={ok ? 'green' : ok === null ? 'grey' : 'red'}>{ok ? 'Healthy' : ok === null ? 'Not checked' : 'Not working'}</StatusPill>
              {!c.enabled && <StatusPill tone="grey">Switched off</StatusPill>}
            </div>
            <p className="mt-1.5 break-words">{message ?? 'Press Test connection.'}</p>
            {checkedAt && <p className="mt-1 text-xs text-muted">Checked {formatDateTime(checkedAt)}</p>}
          </div>
        </div>
        {daysLeft !== null && daysLeft <= 30 && (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-danger">
            {daysLeft <= 0 ? 'The access token has expired.' : `The access token expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'}.`} Create a new one in Ajaa Realty Solution and paste it below.
          </p>
        )}
        {!c.hasSecret && <p className="text-xs text-muted">No signing secret is saved. Ajaa Realty Solution refuses unsigned leads if its endpoint has one.</p>}
      </CardContent>
    </Card>
  );
}

function TransferCard({ c, pending, onTransfer }: { c: CrmConnection; pending: boolean; onTransfer: (scope: 'pending' | 'failed') => void }) {
  const [confirm, setConfirm] = useState(false);
  const { counts } = c;
  const notSent = counts.failed + counts.rejected;
  const busy = pending || c.running;
  return (
    <Card>
      <ConfirmDialog
        open={confirm}
        title={`Send ${counts.pending} lead${counts.pending === 1 ? '' : 's'} to Ajaa Realty Solution?`}
        confirmLabel="Transfer"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          onTransfer('pending');
        }}
      >
        They are added to Ajaa Realty Solution as new leads. A lead already there is not added twice.
      </ConfirmDialog>
      <CardHeader>
        <CardTitle>Transfer</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Count label="To send" value={counts.pending} />
          <Count label="Sent" value={counts.sent} to="/leads?transfer=sent" />
          <Count label="Failed" value={counts.failed} to="/leads?transfer=failed" />
          <Count label="Refused" value={counts.rejected} to="/leads?transfer=rejected" />
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setConfirm(true)} disabled={busy || !c.enabled || counts.pending === 0}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
            {c.running ? 'Sending…' : `Transfer ${counts.pending} lead${counts.pending === 1 ? '' : 's'}`}
          </Button>
          {notSent > 0 && (
            <Button variant="outline" onClick={() => onTransfer('failed')} disabled={busy || !c.enabled}>
              <RotateCw className="size-4" aria-hidden /> Send failed and refused again ({notSent})
            </Button>
          )}
        </div>
        <div className="flex flex-col gap-1 text-xs text-muted">
          <p>{c.lastRun ? `Last transfer ${formatDateTime(c.lastRun.at)}: ${c.lastRun.sent} sent, ${c.lastRun.failed} not sent.` : 'No transfer yet.'}</p>
          <p>{c.nextRunOn ? `Next daily transfer: ${formatListDate(c.nextRunOn)} at ${c.dailyTime} (India time).` : 'The daily transfer is off.'}</p>
          {counts.older > 0 && (
            <p>
              {counts.older} lead{counts.older === 1 ? '' : 's'} received before {formatListDate(c.sendFrom)} will not be sent. Change “Send leads received from” below to include them.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function Count({ label, value, to }: { label: string; value: number; to?: string }) {
  return (
    <div className="rounded-lg border px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-lg font-bold tabular-nums">
        {to && value > 0 ? (
          <Link to={to} className="text-primary hover:underline" aria-label={`${value} ${label.toLowerCase()}: show these leads`}>
            {value}
          </Link>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

function SettingsForm({ c }: { c: CrmView }) {
  const qc = useQueryClient();
  const saved = c.connected ? c : null;
  const [f, setF] = useState({
    url: saved?.url ?? '',
    token: '',
    secret: '',
    tokenExpiresOn: saved?.tokenExpiresOn ?? '',
    enabled: saved?.enabled ?? true,
    autoDaily: saved?.autoDaily ?? false,
    dailyTime: saved?.dailyTime ?? '20:00',
    sendFrom: saved?.sendFrom ?? '',
    defaultProject: saved?.defaultProject ?? 'General enquiry',
    defaultSource: saved?.defaultSource ?? 'Website',
  });
  const set = (change: Partial<typeof f>) => setF((v) => ({ ...v, ...change }));

  const save = useMutation({
    mutationFn: () =>
      api<CrmConnection>('/automation/crm', {
        method: 'PUT',
        body: {
          ...f,
          url: f.url.trim(),
          // Empty: the API keeps the saved one.
          token: f.token.trim() || undefined,
          secret: f.secret.trim() || undefined,
          tokenExpiresOn: f.tokenExpiresOn || null,
          sendFrom: f.sendFrom || undefined,
        },
      }),
    onSuccess: (d) => {
      qc.setQueryData(['crm'], d);
      set({ token: '', secret: '', sendFrom: d.sendFrom });
      if (d.health.ok) toast.success('Saved. The connection works.');
      else toast.error('Saved, but the connection does not work. See the reason under Connection health.');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const err = (name: string) => (save.error instanceof ApiError ? save.error.field(name) : undefined);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{saved ? 'Settings' : `Connect ${c.name}`}</CardTitle>
        <CardDescription>Copy the address, access token and signing secret from the incoming-leads endpoint in Ajaa Realty Solution. They are stored encrypted and never shown again.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" autoComplete="off">
          <Field label="Endpoint address" required error={err('url')} hint={`An https address on ${c.allowedHosts.join(' or ')}.`} className="sm:col-span-2">
            <Input type="url" required rule={CRM_RULES.url} value={f.url} onChange={(e) => set({ url: e.target.value })} placeholder={`https://${c.allowedHosts[0] ?? 'arconnect.co.in'}/v1/incoming-leads/…`} />
          </Field>
          <Field label="Access token" required={!saved} error={err('token')} hint={saved ? 'Saved. Leave empty to keep it.' : 'Without the word “Bearer”.'}>
            <Input type="password" autoComplete="new-password" required={!saved} maxLength={500} value={f.token} onChange={(e) => set({ token: e.target.value })} />
          </Field>
          <Field label="Signing secret" error={err('secret')} hint={saved?.hasSecret ? 'Saved. Leave empty to keep it.' : 'Needed if the endpoint checks X-Signature.'}>
            <Input type="password" autoComplete="new-password" maxLength={500} value={f.secret} onChange={(e) => set({ secret: e.target.value })} />
          </Field>
          <Field label="Token expires on" error={err('tokenExpiresOn')} hint="You are warned here 30 days before.">
            <Input type="date" value={f.tokenExpiresOn} onChange={(e) => set({ tokenExpiresOn: e.target.value })} />
          </Field>
          <Field label="Send leads received from" error={err('sendFrom')} hint={saved ? 'Earlier leads are sent only one by one, from Sales → Leads.' : 'Empty: from today. Choose an earlier date to send older leads too.'}>
            <Input type="date" value={f.sendFrom} onChange={(e) => set({ sendFrom: e.target.value })} />
          </Field>
          <Field label="Project when none was chosen" required error={err('defaultProject')} hint="Ajaa Realty Solution needs a project for every lead.">
            <Input required rule={CRM_RULES.text} value={f.defaultProject} onChange={(e) => set({ defaultProject: e.target.value })} />
          </Field>
          <Field label="Lead source" required error={err('defaultSource')} hint="Use a name from Ajaa Realty Solution’s lead sources. Campaign visits send their own source.">
            <Input required rule={CRM_RULES.text} value={f.defaultSource} onChange={(e) => set({ defaultSource: e.target.value })} />
          </Field>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-lg border p-4 sm:col-span-2">
            <Switch label="Send new leads every day" checked={f.autoDaily} onChange={(autoDaily) => set({ autoDaily })} />
            <Field label="At (India time)" error={err('dailyTime')} className="w-40">
              <Input type="time" required value={f.dailyTime} disabled={!f.autoDaily} onChange={(e) => set({ dailyTime: e.target.value.slice(0, 5) })} />
            </Field>
            <Switch label="Connection on" checked={f.enabled} onChange={(enabled) => set({ enabled })} />
          </div>
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {saved ? 'Save and test' : 'Connect'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex h-10 items-center gap-2 text-sm font-medium">
      <input type="checkbox" role="switch" className="size-4 accent-[var(--primary)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
