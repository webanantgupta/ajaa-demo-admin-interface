import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Mail, Phone, Plus, Send, Trash2, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageSkeleton } from '@/components/data/skeleton';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { LEAD_RULES } from '@/config/forms';
import { ApiError, api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { LeadActivity, LeadDetail, LeadStatus, PersonRef } from '@/lib/types';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';
import { useTransferLeads } from '../automation/use-transfer-leads';
import { ChatbotSections, chatActivityText } from './chatbot-sections';
import { CAREER_TOPIC, LEAD_STATUSES, leadTitle, sourceLabel, statusInfo, topicLabel } from './lead-labels';
import { TransferPill } from './transfer-pill';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? <span className="text-muted">—</span>}</dd>
    </div>
  );
}

function activityText(a: LeadActivity): string {
  const d = (a.data ?? {}) as Record<string, unknown>;
  const chat = chatActivityText(a);
  if (chat) return chat;
  switch (a.type) {
    case 'created':
      return `Enquiry received (${sourceLabel(String(d.source ?? ''))})`;
    case 'resubmitted': {
      const details = [d.name, d.projectName, d.requirement].filter(Boolean).join(' · ');
      return `Enquired again: ${topicLabel(String(d.topic ?? ''))}${details ? ` · ${details}` : ''}${d.message ? ` — “${String(d.message)}”` : ''}`;
    }
    case 'status_changed':
      return `Status: ${statusInfo(d.from as LeadStatus).label} → ${statusInfo(d.to as LeadStatus).label}`;
    case 'owner_changed':
      return d.to ? `Assigned to ${String(d.toName ?? 'a team member')}` : 'Unassigned';
    case 'tags_changed':
      return `Tags: ${((d.to as string[]) ?? []).join(', ') || 'none'}`;
    case 'note_added':
      return 'Added a note';
    case 'alert_sent':
      return `Team alerted by email${d.autoReply ? '; visitor thanked' : ''}`;
    case 'crm_delivered':
      return `Sent to the CRM (${String(d.status ?? 'ok')})`;
    case 'crm_failed':
      return `CRM delivery failed: ${String(d.error ?? d.status ?? 'unknown error')} — retrying`;
    case 'transfer_sent':
      return d.duplicate ? 'Sent to Ajaa Realty Solution (it already had this lead)' : 'Sent to Ajaa Realty Solution';
    case 'transfer_failed':
      return `Transfer to Ajaa Realty Solution failed: ${String(d.error ?? 'unknown error')}`;
    default:
      return a.type.replace(/_/g, ' ');
  }
}

/** Whether this lead reached the CRM, and why not. Job applications are never sent. */
function TransferCard({ lead }: { lead: LeadDetail }) {
  const canTransfer = hasPermission(useSessionStore((s) => s.me), 'automation.manage');
  const send = useTransferLeads();
  const t = lead.transfer;
  return (
    <Card>
      <CardHeader>
        <CardTitle>CRM transfer</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <TransferPill transfer={t} />
          <span className="text-xs text-muted">{t?.status === 'sent' ? formatDateTime(t.sentAt) : t ? `Last change ${formatDateTime(t.updatedAt)}` : 'Not sent to Ajaa Realty Solution yet.'}</span>
        </div>
        {t?.error && <p className="text-xs break-words text-danger">{t.error}</p>}
        {canTransfer && t?.status !== 'sent' && lead.status !== 'spam' && (
          <Button variant="outline" onClick={() => send.mutate({ ids: [lead.id] })} disabled={send.isPending}>
            {send.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
            Send to CRM
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function LeadDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useSessionStore((s) => s.me);
  const canUpdate = hasPermission(me, 'leads.update');
  const canAssign = hasPermission(me, 'leads.assign');
  const canDelete = hasPermission(me, 'leads.delete');
  const [note, setNote] = useState('');
  const [tag, setTag] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const lead = useQuery({ queryKey: ['lead', id], queryFn: () => api<LeadDetail>(`/leads/${id}`) });
  const people = useQuery({ queryKey: ['users', 'options'], queryFn: () => api<PersonRef[]>('/users/options'), enabled: canAssign });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['lead', id] });
    void qc.invalidateQueries({ queryKey: ['leads'] });
  };
  const update = useMutation({
    mutationFn: (body: { status?: LeadStatus; ownerId?: string | null; tags?: string[] }) =>
      api(`/leads/${id}`, { method: 'PATCH', body }),
    onSuccess: () => {
      toast.success('Lead updated.');
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const addNote = useMutation({
    mutationFn: (body: string) => api(`/leads/${id}/notes`, { method: 'POST', body: { body } }),
    onSuccess: () => {
      setNote('');
      refresh();
    },
    onError: (e) => toast.error(e instanceof ApiError ? (e.field('body') ?? errorMessage(e)) : errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => api(`/leads/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Lead deleted.');
      void qc.invalidateQueries({ queryKey: ['leads'] });
      void navigate(lead.data?.topic === CAREER_TOPIC ? '/career-leads' : '/leads');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (lead.isPending) return <PageSkeleton cards={2} />;
  if (lead.isError || !lead.data) {
    return (
      <div className="py-16 text-center text-sm text-muted">
        {lead.error instanceof ApiError && lead.error.status === 404 ? 'This lead does not exist or is not assigned to you.' : errorMessage(lead.error)}
      </div>
    );
  }
  const l = lead.data;
  const info = statusInfo(l.status);
  const utm = [l.utmSource, l.utmMedium, l.utmCampaign, l.utmTerm, l.utmContent].filter(Boolean).join(' / ');
  const clickIds = [l.gclid && `GCLID ${l.gclid}`, l.gbraid && `GBRAID ${l.gbraid}`, l.wbraid && `WBRAID ${l.wbraid}`].filter(Boolean).join(' · ');

  return (
    <div className="flex flex-col gap-5">
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${l.displayNumber}?`}
        confirmLabel="Delete"
        danger
        pending={remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate()}
      >
        The lead is removed from every list. This is recorded in the audit log.
      </ConfirmDialog>
      <PageHeader
        title={leadTitle(l)}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {l.displayNumber} · received {formatDateTime(l.createdAt)}
            <StatusPill tone={info.tone}>{info.label}</StatusPill>
          </span>
        }
        onBack={() => void navigate(-1)}
        backLabel="Back to leads"
        actions={
          <>
            {l.phone && (
              <Button variant="outline" onClick={() => (window.location.href = `tel:${l.phone}`)}>
                <Phone className="size-4" aria-hidden /> Call
              </Button>
            )}
            {l.email && (
              <Button variant="outline" onClick={() => (window.location.href = `mailto:${l.email}`)}>
                <Mail className="size-4" aria-hidden /> Email
              </Button>
            )}
            {canDelete && (
              <Button variant="outline" className="text-danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" aria-hidden /> Delete
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Enquiry</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="divide-y">
                <Row label="Type">{topicLabel(l.topic)}</Row>
                <Row label="Property">{l.projectName}</Row>
                <Row label="Name">{l.name}</Row>
                <Row label="Phone">{l.phone}</Row>
                <Row label="Email">{l.email}</Row>
                <Row label="Looking for">{l.requirement}</Row>
                <Row label="Message">{l.message ? <p className="whitespace-pre-wrap">{l.message}</p> : null}</Row>
                <Row label="Source">{sourceLabel(l.source)}</Row>
                <Row label="Times enquired">{l.submissions}</Row>
                {l.pageUrl && <Row label="Page URL">{l.pageUrl}</Row>}
                {utm && <Row label="Campaign">{utm}</Row>}
                {clickIds && <Row label="Ad click IDs">{clickIds}</Row>}
                <Row label="Consent">{l.consentAt ? `Given ${formatDateTime(l.consentAt)}` : null}</Row>
              </dl>
            </CardContent>
          </Card>

          <ChatbotSections lead={l} />

          {l.source !== 'chatbot' && l.formData && Object.keys(l.formData).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Form details</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="divide-y">
                  {Object.entries(l.formData).map(([key, value]) => (
                    <Row key={key} label={key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}>
                      {typeof value === 'object' && value !== null ? (
                        <pre className="whitespace-pre-wrap font-sans">{Array.isArray(value) ? value.join(', ') : JSON.stringify(value, null, 1)}</pre>
                      ) : (
                        String(value)
                      )}
                    </Row>
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {canUpdate && (
                <form
                  className="flex flex-col gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (note.trim()) addNote.mutate(note.trim());
                  }}
                >
                  <Field label="Add a note" hint="Calls, follow-ups, what the customer needs.">
                    <Textarea rule={LEAD_RULES.note} value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
                  </Field>
                  <div className="flex justify-end">
                    <Button type="submit" disabled={!note.trim() || addNote.isPending}>
                      {addNote.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
                      Save note
                    </Button>
                  </div>
                </form>
              )}
              {l.notes.length === 0 ? (
                <p className="text-sm text-muted">No notes yet.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {l.notes.map((n) => (
                    <li key={n.id} className="rounded-lg border bg-surface-muted/50 p-3">
                      <p className="text-sm whitespace-pre-wrap">{n.body}</p>
                      <p className="mt-2 text-xs text-muted">
                        {n.author.fullName} · {formatDateTime(n.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Manage</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <Field label="Status">
                <Select value={l.status} disabled={!canUpdate || update.isPending} onChange={(e) => update.mutate({ status: e.target.value as LeadStatus })}>
                  {LEAD_STATUSES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Owner" hint={canAssign ? undefined : 'Only a Lead Manager can reassign.'}>
                <Select
                  value={l.ownerId ?? ''}
                  disabled={!canAssign || update.isPending}
                  searchable
                  onChange={(e) => update.mutate({ ownerId: e.target.value || null })}
                >
                  <option value="">Unassigned</option>
                  {(people.data ?? (l.owner ? [l.owner] : [])).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium">Tags</span>
                <div className="flex flex-wrap gap-1.5">
                  {l.tags.length === 0 && <span className="text-xs text-muted">No tags</span>}
                  {l.tags.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded-full border bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                      {t}
                      {canUpdate && (
                        <button type="button" aria-label={`Remove tag ${t}`} onClick={() => update.mutate({ tags: l.tags.filter((x) => x !== t) })}>
                          <X className="size-3" aria-hidden />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                {canUpdate && (
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const t = tag.trim();
                      if (t && !l.tags.includes(t)) update.mutate({ tags: [...l.tags, t] });
                      setTag('');
                    }}
                  >
                    <Input rule={LEAD_RULES.tag} value={tag} onChange={(e) => setTag(e.target.value)} placeholder="e.g. hot, investor" aria-label="New tag" />
                    <Button type="submit" variant="outline" size="icon" aria-label="Add tag" disabled={!tag.trim()}>
                      <Plus className="size-4" aria-hidden />
                    </Button>
                  </form>
                )}
              </div>
            </CardContent>
          </Card>

          {l.topic !== CAREER_TOPIC && <TransferCard lead={l} />}

          <Card>
            <CardHeader>
              <CardTitle>Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative flex flex-col gap-4 border-l pl-4">
                {l.activities.map((a) => (
                  <li key={a.id} className="relative">
                    <span aria-hidden className="absolute top-1.5 -left-[1.3rem] size-2.5 rounded-full border-2 border-surface bg-primary" />
                    <p className="text-sm">{activityText(a)}</p>
                    <p className="text-xs text-muted">
                      {a.actor ? `${a.actor.fullName} · ` : ''}
                      {formatDateTime(a.createdAt)}
                    </p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
