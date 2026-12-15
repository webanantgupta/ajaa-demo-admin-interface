import { Link } from 'react-router';
import { StatusPill } from '@/components/data/status-pill';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BRAND } from '@/lib/brand';
import { formatDateTime } from '@/lib/format';
import type { LeadActivity, LeadDetail } from '@/lib/types';
import { CALLBACK_STATUS } from '../callbacks/callback-status';

type Project = { slug: string; name: string };

export function chatActivityText(a: LeadActivity): string | null {
  const d = (a.data ?? {}) as Record<string, unknown>;
  switch (a.type) {
    case 'chat_recommendations': {
      const n = ((d.projects as Project[] | undefined) ?? []).length;
      return d.kind === 'none' ? 'Chatbot found no matching property' : `Chatbot showed ${n} ${d.kind === 'exact' ? 'matching' : 'alternative'} properties`;
    }
    case 'property_clicked':
      return `Opened ${String(d.name ?? d.slug)} from the chat`;
    case 'callback_requested':
      return 'Asked for a call back';
    case 'callback_assigned':
      return `Call back assigned to ${String(d.toName ?? 'a team member')}`;
    case 'callback_reassigned':
      return `Call back reassigned to ${String(d.toName ?? 'a team member')}`;
    case 'callback_updated':
      return `Call back ${CALLBACK_STATUS[d.status as keyof typeof CALLBACK_STATUS]?.label.toLowerCase() ?? 'updated'}${d.note ? `: “${String(d.note).slice(0, 200)}”` : ''}`;
    default:
      return null;
  }
}

function Projects({ title, items }: { title: string; items: Project[] }) {
  return (
    <div>
      <h3 className="text-sm font-medium">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted">None yet.</p>
      ) : (
        <ul className="mt-1 flex flex-wrap gap-2">
          {items.map((p) => (
            <li key={p.slug}>
              <a href={`${BRAND.website}/property/${p.slug}`} target="_blank" rel="noreferrer" className="rounded-full border px-2.5 py-1 text-xs hover:border-primary hover:text-primary">
                {p.name}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Chatbot answers, the properties shown and opened, and the call-back history. */
export function ChatbotSections({ lead }: { lead: LeadDetail }) {
  const answers = (lead.formData?.answers as { key: string; label: string; display: string }[] | undefined) ?? [];
  const unique = (list: Project[]) => [...new Map(list.map((p) => [p.slug, p])).values()];
  const data = (type: string) => lead.activities.filter((a) => a.type === type).map((a) => a.data as Record<string, unknown>);
  const shown = unique(data('chat_recommendations').flatMap((d) => (d.projects as Project[] | undefined) ?? []));
  const clicked = unique(data('property_clicked') as unknown as Project[]);
  const callbacks = lead.callbacks ?? [];
  if (!answers.length && !callbacks.length && !shown.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Chatbot</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {answers.length > 0 && (
          <dl className="divide-y">
            {answers.map((a) => (
              <div key={a.key} className="grid grid-cols-[8rem_1fr] gap-3 py-2 text-sm">
                <dt className="text-muted">{a.label}</dt>
                <dd className="min-w-0 break-words whitespace-pre-wrap">{a.display}</dd>
              </div>
            ))}
          </dl>
        )}
        <Projects title="Recommended properties" items={shown} />
        <Projects title="Opened by the visitor" items={clicked} />
        {callbacks.length > 0 && (
          <div>
            <h3 className="text-sm font-medium">Call-back history</h3>
            <ul className="mt-1 flex flex-col gap-2">
              {callbacks.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <StatusPill tone={CALLBACK_STATUS[c.status].tone}>{CALLBACK_STATUS[c.status].label}</StatusPill>
                  <span>{formatDateTime(c.requestedAt)}</span>
                  {c.assignee && <span className="text-muted">· {c.assignee.fullName}</span>}
                  {c.note && <span className="text-muted">· {c.note}</span>}
                </li>
              ))}
            </ul>
            <Link to="/callbacks" className="mt-2 inline-block text-sm text-primary hover:underline">
              Open the call-back queue
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
