import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { PageSkeleton } from '@/components/data/skeleton';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { toast } from '@/stores/toast-store';
import { BudgetsEditor, FieldsEditor, FlowEditor, MessagesEditor, Preview } from './editors';
import type { Content, Draft } from './types';

const TABS = [
  { key: 'fields', label: 'Form fields' },
  { key: 'budgets', label: 'Locations & budgets' },
  { key: 'flow', label: 'Questions' },
  { key: 'messages', label: 'Messages' },
  { key: 'report', label: 'Report' },
];

/** Options are typed one per line: drop the blank lines before saving. */
const tidy = (c: Content): Content => ({ ...c, fields: c.fields.map((f) => ({ ...f, options: f.options.map((o) => o.trim()).filter(Boolean) })) });

export function ChatbotPage() {
  const qc = useQueryClient();
  const draft = useQuery({ queryKey: ['chatbot', 'draft'], queryFn: () => api<Draft>('/chatbot/draft'), refetchOnWindowFocus: false });
  const [tab, setTab] = useState('fields');
  /** Unsaved edits; null while the screen shows the saved draft. */
  const [edited, setEdited] = useState<Content | null>(null);
  const [error, setError] = useState('');

  const done = (d: Draft, message: string) => {
    qc.setQueryData(['chatbot', 'draft'], d);
    setEdited(null);
    setError('');
    toast.success(message);
  };
  const put = () => api<Draft>('/chatbot/draft', { method: 'PUT', body: { revision: draft.data!.revision, content: tidy(edited!) } });
  const save = useMutation({ mutationFn: put, onSuccess: (d) => done(d, 'Draft saved.'), onError: (e) => setError(errorMessage(e)) });
  const publish = useMutation({
    mutationFn: async () => {
      let revision = draft.data!.revision;
      if (edited) {
        const saved = await put();
        qc.setQueryData(['chatbot', 'draft'], saved);
        setEdited(null);
        revision = saved.revision;
      }
      return api<Draft>('/chatbot/publish', { method: 'POST', body: { revision } });
    },
    onSuccess: (d) => done(d, 'Published. The website shows it now.'),
    onError: (e) => setError(errorMessage(e)),
  });

  if (draft.isPending) return <PageSkeleton cards={2} />;
  if (draft.isError) return <p className="py-16 text-center text-sm text-muted">{errorMessage(draft.error)}</p>;

  const { published, localities, problems } = draft.data;
  const content = edited ?? draft.data.content;
  const change = (patch: Partial<Content>) => setEdited({ ...content, ...patch });
  const busy = save.isPending || publish.isPending;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Chatbot"
        description={
          published
            ? `Version ${published.version} is live (${formatDateTime(published.publishedAt)}${published.publishedBy ? `, ${published.publishedBy.fullName}` : ''}).${published.changed || edited ? ' You have unpublished changes.' : ''}`
            : 'Not published yet: the website shows its usual enquiry button until you publish.'
        }
        actions={
          <>
            <Button variant="outline" disabled={!edited || busy} onClick={() => save.mutate()}>
              Save draft
            </Button>
            <Button disabled={busy || (!edited && published !== null && !published.changed)} onClick={() => publish.mutate()}>
              Publish
            </Button>
          </>
        }
      />
      <FormError message={error || undefined} />
      {!edited && problems.length > 0 && (
        <div role="status" className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
          <p className="font-semibold">Fix before publishing:</p>
          <ul className="list-disc pl-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      <FilterCapsules label="Chatbot sections" active={tab} onSelect={setTab} items={TABS} />
      {tab === 'fields' && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <FieldsEditor content={content} change={change} />
          <Preview content={content} localities={localities} />
        </div>
      )}
      {tab === 'budgets' && <BudgetsEditor content={content} change={change} localities={localities} />}
      {tab === 'flow' && <FlowEditor content={content} change={change} />}
      {tab === 'messages' && <MessagesEditor content={content} change={change} />}
      {tab === 'report' && <Report />}
    </div>
  );
}

interface Numbers {
  chatsOpened: number;
  formsStarted: number;
  formsSubmitted: number;
  propertyClicks: number;
  callbackRequests: number;
  avgAssignSeconds: number | null;
}

const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);

function Report() {
  const [from, setFrom] = useState(() => day(29));
  const [to, setTo] = useState(() => day(0));
  const report = useQuery({ queryKey: ['chatbot', 'report', from, to], queryFn: () => api<Numbers>('/chatbot/report', { query: { from, to } }), enabled: Boolean(from && to) });
  const r = report.data;
  const wait = r?.avgAssignSeconds;
  const cards: [string, string | number][] = r
    ? [
        ['Chats opened', r.chatsOpened],
        ['Forms started', r.formsStarted],
        ['Forms submitted', r.formsSubmitted],
        ['Property clicks', r.propertyClicks],
        ['Call-back requests', r.callbackRequests],
        ['Average time to assign', wait === null || wait === undefined ? '—' : wait < 60 ? `${wait} s` : `${Math.round(wait / 60)} min`],
      ]
    : [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <Field label="From">
          <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="To">
          <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      {report.isError && <FormError message={errorMessage(report.error)} />}
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map(([label, value]) => (
          <Card key={label}>
            <CardContent className="pt-5">
              <p className="text-sm text-muted">{label}</p>
              <p className="text-2xl font-bold text-primary tabular-nums">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
