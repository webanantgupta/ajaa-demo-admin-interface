import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, CalendarClock, ExternalLink, Eye, History, Loader2, RotateCcw, Send, Trash2, Undo2, UploadCloud } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router';
import { PageSkeleton } from '@/components/data/skeleton';
import { StatusPill } from '@/components/data/status-pill';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { toIsoDate } from '@/components/ui/date-picker';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { Drawer } from '@/components/ui/drawer';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError, api, errorMessage } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { formatDateTime } from '@/lib/format';
import type { ContentType, EntryDetail, Revision } from '@/lib/types';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';
import { ObjectEditor, type Errors } from './field-editor';
import { ENTRY_STATUS, useContentTypes, WEBSITE } from './use-types';
import { liveState, type LiveState } from '@/modules/publishing/build-progress';
import { BUILD_STATUS_KEY, useBuildStatus } from '@/modules/publishing/build-status';
import { SearchSnippet } from '../seo/search-snippet';

type Obj = Record<string, unknown>;

function toErrors(e: unknown): Errors {
  if (!(e instanceof ApiError) || !e.problem.errors) return {};
  return Object.fromEntries(Object.entries(e.problem.errors).map(([k, v]) => [k, v[0] ?? 'Invalid']));
}

/** `2026-11-30T10:00` in local time ↔ ISO. */
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function EntryEditorPage() {
  const { type = '', id = 'new' } = useParams();
  const isNew = id === 'new';
  const types = useContentTypes();
  const t = types.data?.find((x) => x.key === type);
  const entry = useQuery({ queryKey: ['cms', 'entry', id], queryFn: () => api<EntryDetail>(`/cms/entries/${id}`), enabled: !isNew });
  // Kept here, not in the editor: publishing saves first, and the new version remounts the editor.
  const [errors, setErrors] = useState<Errors>({});
  useEffect(() => setErrors({}), [id]);

  if (types.isPending || (!isNew && entry.isPending)) return <PageSkeleton cards={2} />;
  if (!t) return <p className="py-16 text-center text-sm text-muted">Unknown content type.</p>;
  if (!isNew && (entry.isError || !entry.data)) return <p className="py-16 text-center text-sm text-danger">{errorMessage(entry.error)}</p>;
  return <Editor key={entry.data ? `${entry.data.id}:${entry.data.version}` : 'new'} t={t} entry={isNew ? null : entry.data!} errors={errors} setErrors={setErrors} />;
}

function Editor({ t, entry, errors, setErrors }: { t: ContentType; entry: EntryDetail | null; errors: Errors; setErrors: (e: Errors) => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useSessionStore((s) => s.me);
  const canWrite = hasPermission(me, 'content.write');
  const canPublish = hasPermission(me, 'content.publish');
  const initial = useMemo(() => (entry?.content ?? structuredClone(t.empty)) as Obj, [entry, t]);
  const [content, setContent] = useState<Obj>(initial);
  const [slug, setSlug] = useState(entry?.slug ?? '');
  // A new page's address follows its title until the editor types their own.
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'unpublish' | 'delete' | 'discard' | 'archive' | null>(null);
  const [showRevisions, setShowRevisions] = useState(false);
  const [scheduleAt, setScheduleAt] = useState(entry?.scheduledAt ? toLocalInput(entry.scheduledAt) : '');
  const dirty = JSON.stringify(content) !== JSON.stringify(initial) || (entry !== null && slug !== entry.slug);

  // Never lose typing: confirm before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && busy === null && currentLocation.pathname !== nextLocation.pathname);

  const refresh = (next?: EntryDetail) => {
    void qc.invalidateQueries({ queryKey: ['cms'] });
    void qc.invalidateQueries({ queryKey: BUILD_STATUS_KEY });
    if (next) qc.setQueryData(['cms', 'entry', next.id], next);
  };

  async function run<T>(label: string, fn: () => Promise<T>): Promise<T | undefined> {
    setBusy(label);
    try {
      return await fn();
    } catch (e) {
      const errs = toErrors(e);
      setErrors(errs);
      toast.error(Object.keys(errs).length ? `${errorMessage(e)} (${Object.keys(errs).length} field${Object.keys(errs).length === 1 ? '' : 's'})` : errorMessage(e));
      return undefined;
    } finally {
      setBusy(null);
    }
  }

  /** Saves the working copy; returns the saved entry (or the current one when nothing changed). */
  async function save(): Promise<EntryDetail | undefined> {
    if (entry && !dirty) return entry;
    return run('save', async () => {
      const saved = entry
        ? await api<EntryDetail>(`/cms/entries/${entry.id}`, { method: 'PUT', body: { content, version: entry.version, ...(slug !== entry.slug ? { slug } : {}) } })
        : await api<EntryDetail>('/cms/entries', { method: 'POST', body: { type: t.key, content, ...(slug ? { slug } : {}) } });
      setErrors({});
      refresh(saved);
      if (!entry) {
        toast.success('Draft created.');
        void navigate(`/content/${t.key}/${saved.id}`, { replace: true });
      } else toast.success('Draft saved.');
      return saved;
    });
  }

  async function publish() {
    const saved = await save();
    if (!saved) return;
    const done = await run('publish', () => api<EntryDetail>(`/cms/entries/${saved.id}/publish`, { method: 'POST', body: { version: saved.version } }));
    if (done) {
      setErrors({});
      refresh(done);
      toast.success('Published. Follow the website update at the top of the page.');
    }
  }

  async function action(path: string, label: string, body: object = {}, success = 'Done.') {
    if (!entry) return;
    const done = await run(label, () => api<EntryDetail>(`/cms/entries/${entry.id}/${path}`, { method: 'POST', body }));
    if (done) {
      refresh(done);
      toast.success(success);
    }
  }

  /** Opens the saved draft on the website (a 1-hour link), saving first. */
  async function preview() {
    const saved = await save();
    if (!saved) return;
    const link = await run('preview', () => api<{ token: string; path: string | null }>(`/cms/entries/${saved.id}/preview`, { method: 'POST' }));
    if (link) window.open(`${WEBSITE}/preview?token=${encodeURIComponent(link.token)}`, '_blank', 'noopener');
  }

  const seo = seoFields(t, content);
  const title = str(content[t.titleField]);
  const suggested = !entry && !slugTouched ? slugify(title) : null;
  if (suggested !== null && suggested !== slug) setSlug(suggested);
  const canonicalPath = canonicalPathOf(t, content);
  const ownPath = t.url ? t.url.replace('{slug}', slug || '…') : null;
  // “/property/my-page” in the canonical field, when it is this kind of page: offer it as the address.
  const canonicalSlug = t.kind === 'collection' && t.url?.includes('{slug}') && canonicalPath ? slugFromPath(t.url, canonicalPath) : null;
  const build = useBuildStatus();
  const live = entry?.isLive ? liveState(entry.publishedAt, build.data) : null;
  const st = entry ? ENTRY_STATUS[entry.status] : null;
  const liveUrl = entry?.isLive && entry.url ? `${WEBSITE}${entry.url}` : null;

  return (
    <div className="flex flex-col gap-5">
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        confirmLabel="Leave"
        danger
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      >
        Your changes to this {t.label.toLowerCase()} have not been saved.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'delete' ? 'Delete this draft?' : confirm === 'unpublish' ? 'Take this offline?' : confirm === 'archive' ? 'Archive this?' : 'Discard your changes?'}
        confirmLabel={confirm === 'delete' ? 'Delete' : confirm === 'unpublish' ? 'Unpublish' : confirm === 'archive' ? 'Archive' : 'Discard'}
        danger
        pending={busy !== null}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const c = confirm;
          setConfirm(null);
          if (c === 'discard') {
            setContent(initial);
            setSlug(entry?.slug ?? '');
            setErrors({});
          } else if (c === 'unpublish') void action('unpublish', 'unpublish', {}, 'Taken offline. The website rebuilds shortly.');
          else if (c === 'archive') void action('archive', 'archive', {}, 'Archived. Find it under the Archived filter.');
          else if (c === 'delete' && entry)
            void run('delete', async () => {
              await api(`/cms/entries/${entry.id}`, { method: 'DELETE' });
              refresh();
              toast.success('Deleted.');
              void navigate(`/content/${t.key}`, { replace: true });
            });
        }}
      >
        {confirm === 'archive'
          ? 'It goes off the website (if live) and out of the list. Restore it from the Archived filter at any time.'
          : confirm === 'unpublish'
          ? `It disappears from the website after the next rebuild. The draft stays here.${t.key === 'project' ? ' Pages that link to it leave it out until you publish it again.' : ''}`
          : confirm === 'delete'
            ? 'This cannot be undone.'
            : 'The form goes back to the last saved version.'}
      </ConfirmDialog>

      <PageHeader
        title={entry ? entry.title : `New ${t.label.toLowerCase()}`}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {t.label}
            {st && <StatusPill tone={st.tone}>{st.label}</StatusPill>}
            {entry?.isLive && entry.hasUnpublishedChanges && (
              <StatusPill tone="amber" sub>
                Unpublished changes
              </StatusPill>
            )}
            {dirty && (
              <StatusPill tone="orange" sub>
                Not saved
              </StatusPill>
            )}
          </span>
        }
        onBack={() => void navigate(t.kind === 'collection' ? `/content/${t.key}` : '/content')}
        backLabel="Back"
        actions={
          <>
            {liveUrl && (
              <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border bg-surface px-3.5 text-sm hover:bg-surface-muted">
                <ExternalLink className="size-4" aria-hidden /> View on site
              </a>
            )}
            {entry && t.url && (
              <Button variant="outline" onClick={() => void preview()} disabled={busy !== null}>
                {busy === 'preview' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Eye className="size-4" aria-hidden />} Preview
              </Button>
            )}
            {canWrite && (
              <Button variant="outline" onClick={() => void save()} disabled={!dirty || busy !== null}>
                {busy === 'save' && <Loader2 className="size-4 animate-spin" aria-hidden />} Save draft
              </Button>
            )}
            {canPublish ? (
              <Button onClick={() => void publish()} disabled={busy !== null || (!dirty && entry?.isLive === true && !entry.hasUnpublishedChanges)}>
                {busy === 'publish' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UploadCloud className="size-4" aria-hidden />}
                {entry?.isLive ? 'Publish changes' : 'Publish'}
              </Button>
            ) : (
              canWrite &&
              entry &&
              entry.status === 'draft' && (
                <Button onClick={() => void save().then((s) => s && action('submit', 'submit', {}, 'Sent for review.'))} disabled={busy !== null}>
                  <Send className="size-4" aria-hidden /> Send for review
                </Button>
              )
            )}
          </>
        }
      />

      {Object.keys(errors).length > 0 && (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {Object.keys(errors).length} field{Object.keys(errors).length === 1 ? ' needs' : 's need'} attention. Sections with problems are marked “to fix”.
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <CardContent className="pt-6">
            <fieldset disabled={!canWrite} className="min-w-0">
              <ObjectEditor fields={t.fields} value={content} onChange={setContent} path="content" errors={errors} />
            </fieldset>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          {t.kind === 'collection' && (
            <Card>
              <CardHeader>
                <CardTitle>Address</CardTitle>
              </CardHeader>
              <CardContent>
                <Field
                  label="Slug"
                  error={errors.slug}
                  hint={entry?.isLive ? (canPublish ? 'Changing a live address adds a redirect from the old one automatically.' : 'This page is live: only an editor can change its address.') : isAuto(entry, slug) ? 'Made from the title when you first save.' : undefined}
                >
                  <Input
                    value={slug}
                    disabled={Boolean(entry?.isLive) && !canPublish}
                    maxLength={120}
                    placeholder="made-from-the-title"
                    onChange={(e) => {
                      setSlugTouched(true);
                      // A pasted address such as /property/my-page keeps only its last part.
                      const typed = e.target.value.includes('/') ? (e.target.value.split('/').filter(Boolean).pop() ?? '') : e.target.value;
                      setSlug(typed.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-{2,}/g, '-'));
                    }}
                    onBlur={() => setSlug((current) => current.replace(/^-+|-+$/g, ''))}
                  />
                </Field>
                {t.url && <p className="mt-2 text-xs break-all text-muted">{ownPath}</p>}
                {canonicalSlug && canonicalSlug !== slug && !(Boolean(entry?.isLive) && !canPublish) && (
                  <p className="mt-2 text-xs text-muted">
                    The canonical field holds <b>{canonicalPath}</b>, which is not this page’s address.{' '}
                    <button
                      type="button"
                      className="font-semibold text-primary underline underline-offset-2"
                      onClick={() => {
                        setSlugTouched(true);
                        setSlug(canonicalSlug);
                      }}
                    >
                      Use “{canonicalSlug}” as the slug
                    </button>
                  </p>
                )}
                {canonicalPath && ownPath && canonicalPath !== ownPath && (
                  <p className="mt-2 rounded-md bg-warning/10 p-2 text-xs text-warning">
                    The canonical tag points to another page ({canonicalPath}), so Google treats this page as a copy and it is left out of the sitemap. To change <i>this</i> page’s address, edit the slug above and leave canonical empty.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {seo && (
            <Card>
              <CardHeader>
                <CardTitle>Google preview</CardTitle>
              </CardHeader>
              <CardContent>
                <SearchSnippet
                  siteName={BRAND.name}
                  url={`${WEBSITE}${(t.url ?? '').replace('{slug}', slug || '…')}`}
                  title={seo.title}
                  description={seo.description}
                  autoTitle={seo.automatic ? 'Written automatically from the name, type and locality' : undefined}
                  autoDescription={seo.automatic ? 'Written automatically from the facts' : undefined}
                  noindex={seo.noindex}
                />
                <p className="mt-2 text-xs text-muted">
                  Edit it under “Search engines (SEO)”. <Link to="/seo" className="font-semibold text-primary hover:underline">SEO health</Link> checks every page.
                </p>
              </CardContent>
            </Card>
          )}

          {entry && (
            <Card>
              <CardHeader>
                <CardTitle>Publishing</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                {live && <StatusPill tone={LIVE[live].tone}>{LIVE[live].label}</StatusPill>}
                <p className="text-muted">
                  {entry.publishedAt ? `Last published ${formatDateTime(entry.publishedAt)}.` : 'Never published.'}
                  <br />
                  Version {entry.version}
                  {entry.updatedBy ? `, saved by ${entry.updatedBy.fullName}` : ''} {formatDateTime(entry.updatedAt)}.
                </p>
                {canPublish && (
                  <div className="flex flex-col gap-2 border-t pt-3">
                    <Field label="Publish automatically at" hint="Uses your local time.">
                      <DateTimePicker value={scheduleAt} onChange={setScheduleAt} min={toIsoDate(new Date())} />
                    </Field>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!scheduleAt || busy !== null || dirty}
                        title={dirty ? 'Save first' : undefined}
                        onClick={() => void action('schedule', 'schedule', { at: new Date(scheduleAt).toISOString(), version: entry.version }, 'Scheduled.')}
                      >
                        <CalendarClock className="size-4" aria-hidden /> Schedule
                      </Button>
                      {entry.scheduledAt && (
                        <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => void action('schedule', 'schedule', { at: null }, 'Schedule cancelled.').then(() => setScheduleAt(''))}>
                          Cancel schedule
                        </Button>
                      )}
                    </div>
                    {entry.scheduledAt && <p className="text-xs text-primary">Goes live {formatDateTime(entry.scheduledAt)}. Saving any change cancels the schedule.</p>}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 border-t pt-3">
                  <Button variant="outline" size="sm" onClick={() => setShowRevisions(true)}>
                    <History className="size-4" aria-hidden /> History
                  </Button>
                  {dirty && (
                    <Button variant="ghost" size="sm" onClick={() => setConfirm('discard')}>
                      <Undo2 className="size-4" aria-hidden /> Discard changes
                    </Button>
                  )}
                  {canPublish && t.kind === 'collection' && entry.isLive && (
                    <Button variant="ghost" size="sm" className="text-danger" onClick={() => setConfirm('unpublish')}>
                      Unpublish
                    </Button>
                  )}
                  {canPublish && t.kind === 'collection' && entry.status !== 'archived' && (
                    <Button variant="ghost" size="sm" onClick={() => setConfirm('archive')}>
                      <Archive className="size-4" aria-hidden /> Archive
                    </Button>
                  )}
                  {canPublish && entry.status === 'archived' && (
                    <Button variant="ghost" size="sm" onClick={() => void action('unarchive', 'unarchive', {}, 'Restored as a draft.')}>
                      <ArchiveRestore className="size-4" aria-hidden /> Restore from archive
                    </Button>
                  )}
                  {canPublish && t.kind === 'collection' && !entry.isLive && (
                    <Button variant="ghost" size="sm" className="text-danger" onClick={() => setConfirm('delete')}>
                      <Trash2 className="size-4" aria-hidden /> Delete
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {entry && (
        <Revisions
          open={showRevisions}
          onClose={() => setShowRevisions(false)}
          entry={entry}
          canRestore={canWrite}
          onRestored={(e) => {
            setShowRevisions(false);
            refresh(e);
            toast.success('Restored into the draft. Publish to make it live.');
          }}
        />
      )}
    </div>
  );
}

/** Is the published version on the website yet? */
const LIVE: Record<LiveState, { label: string; tone: 'green' | 'orange' | 'red' | 'amber' }> = {
  live: { label: 'Live on the website', tone: 'green' },
  updating: { label: 'Website is updating', tone: 'orange' },
  failed: { label: 'Not on the website: update failed', tone: 'red' },
  manual: { label: 'Not on the website: deploy it by hand', tone: 'amber' },
  pending: { label: 'Not on the website yet', tone: 'amber' },
};

const isAuto = (entry: EntryDetail | null, slug: string) => !entry && !slug;

/** Same rules as the API: lower-case letters, digits and single dashes. */
const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);

/** The path in the page's canonical field (a path, or a full address on any host), or null. */
function canonicalPathOf(t: ContentType, content: Obj): string | null {
  const group = t.fields.some((f) => f.key === 'seo') ? ((content.seo ?? {}) as Obj) : content;
  const raw = str(group.canonical);
  if (!raw) return null;
  try {
    const path = new URL(raw, 'https://site.invalid').pathname;
    return path.length > 1 ? path.replace(/\/+$/, '') : path;
  } catch {
    return null;
  }
}

/** “/property/{slug}” + “/property/my-page” → “my-page”; null when the path is another kind of page. */
function slugFromPath(pattern: string, path: string): string | null {
  const [before, after = ''] = pattern.split('{slug}');
  if (!path.startsWith(before ?? '') || !path.endsWith(after)) return null;
  const value = path.slice((before ?? '').length, path.length - after.length);
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : null;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
/**
 * The SEO fields of the form, if this type has them: a “Search engines (SEO)” group on fixed pages,
 * or seoTitle / seoDescription on properties (which the website fills automatically).
 */
function seoFields(t: ContentType, content: Obj): { title: string; description: string; noindex: boolean; automatic: boolean } | null {
  if (!t.url) return null;
  if (t.fields.some((f) => f.key === 'seo')) {
    const s = (content.seo ?? {}) as Obj;
    return { title: str(s.title), description: str(s.description), noindex: s.noindex === true, automatic: false };
  }
  if (t.fields.some((f) => f.key === 'seoTitle')) return { title: str(content.seoTitle), description: str(content.seoDescription), noindex: content.noindex === true, automatic: true };
  return null;
}

const ACTIONS: Record<string, string> = {
  saved: 'Saved',
  published: 'Published',
  unpublished: 'Unpublished',
  imported: 'Imported from the website',
};

function Revisions({ open, onClose, entry, canRestore, onRestored }: { open: boolean; onClose: () => void; entry: EntryDetail; canRestore: boolean; onRestored: (e: EntryDetail) => void }) {
  const revs = useQuery({ queryKey: ['cms', 'revisions', entry.id], queryFn: () => api<Revision[]>(`/cms/entries/${entry.id}/revisions`), enabled: open });
  const [busy, setBusy] = useState<string | null>(null);
  const restore = useMutation({
    mutationFn: (rid: string) => api<EntryDetail>(`/cms/entries/${entry.id}/revisions/${rid}/restore`, { method: 'POST' }),
    onMutate: (rid) => setBusy(rid),
    onSettled: () => setBusy(null),
    onSuccess: onRestored,
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Drawer open={open} onClose={onClose} title="History" description="Every save and publish. Restoring copies an old version into the draft." size="md">
      {revs.isPending ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {(revs.data ?? []).map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <div className="min-w-0 text-sm">
                <p className="font-semibold">
                  {ACTIONS[r.action] ?? r.action} · v{r.version}
                </p>
                <p className="text-xs text-muted">
                  {formatDateTime(r.createdAt)}
                  {r.author ? ` · ${r.author.fullName}` : ''}
                  {r.note ? ` · ${r.note}` : ''}
                </p>
              </div>
              {canRestore && (
                <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => restore.mutate(r.id)}>
                  {busy === r.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RotateCcw className="size-4" aria-hidden />} Restore
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
    </Drawer>
  );
}
