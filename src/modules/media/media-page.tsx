import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink, Loader2, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { FilterCapsules } from '@/components/data/filter-capsules';
import { TablePager } from '@/components/data/table-pager';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Drawer } from '@/components/ui/drawer';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Meter } from '@/components/ui/meter';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useListParams } from '@/lib/list-params';
import type { MediaAsset, MediaList } from '@/lib/types';
import { formatBytes, uploadMedia } from '@/lib/upload';
import { toast } from '@/stores/toast-store';
import { MediaGrid, MediaThumb } from './media-grid';

/** Images and documents in object storage, served to the website through the CDN. */
export function MediaPage() {
  const qc = useQueryClient();
  const lp = useListParams(40);
  const kind = lp.params.get('kind') ?? 'all';
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const query = {
    q: lp.q || undefined,
    kind: kind === 'image' || kind === 'document' ? kind : undefined,
    missingAlt: kind === 'missingAlt' ? 'true' : undefined,
    page: lp.page,
    pageSize: lp.pageSize,
  };
  const media = useQuery({ queryKey: ['media', query], queryFn: () => api<MediaList>('/media', { query }), placeholderData: keepPreviousData });

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    let ok = 0;
    for (const file of Array.from(files)) {
      setUploading(file.name);
      try {
        await uploadMedia(file);
        ok++;
      } catch (e) {
        toast.error(`${file.name}: ${errorMessage(e)}`);
      }
    }
    setUploading(null);
    if (fileRef.current) fileRef.current.value = '';
    if (ok) toast.success(`${ok} file${ok === 1 ? '' : 's'} uploaded. Add alt text to images before using them.`);
    void qc.invalidateQueries({ queryKey: ['media'] });
  }

  const d = media.data;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Media library"
        description="Images and PDFs for the website. Images get resized WebP copies automatically. Anyone with a file's link can open it, so never upload private documents."
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif,application/pdf"
              className="hidden"
              onChange={(e) => void upload(e.target.files)}
            />
            <Button onClick={() => fileRef.current?.click()} disabled={uploading !== null}>
              {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
              {uploading ? `Uploading ${uploading}…` : 'Upload files'}
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterCapsules
          label="Filter media"
          loading={!d}
          active={kind}
          onSelect={(k) => lp.update({ kind: k === 'all' ? null : k })}
          items={[
            { key: 'all', label: 'All', count: d?.counts.all },
            { key: 'image', label: 'Images', count: d?.counts.image },
            { key: 'document', label: 'Documents', count: d?.counts.document },
            { key: 'missingAlt', label: 'Missing alt text', count: d?.counts.missingAlt },
          ]}
        />
        {d && (
          <div className="w-56 text-xs text-muted">
            <Meter value={Math.round((d.usage.usedBytes / d.usage.quotaBytes) * 100)} label="Storage used" />
            <span>
              {formatBytes(d.usage.usedBytes)} of {formatBytes(d.usage.quotaBytes)}
            </span>
          </div>
        )}
      </div>
      <Input type="search" placeholder="Search file name, alt text or title" value={lp.search} onChange={(e) => lp.setSearch(e.target.value)} aria-label="Search media" className="max-w-md" />
      {!d ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : d.items.length === 0 ? (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted">Nothing here yet. Upload images or PDFs to use them on the website.</p>
      ) : (
        <>
          <MediaGrid items={d.items} onSelect={(a) => setOpenId(a.id)} />
          <TablePager
            page={lp.page}
            pageCount={Math.max(1, Math.ceil(d.total / lp.pageSize))}
            total={d.total}
            start={(lp.page - 1) * lp.pageSize + 1}
            end={Math.min(lp.page * lp.pageSize, d.total)}
            onPageChange={(page) => lp.update({ page })}
            unit="files"
          />
        </>
      )}
      <MediaDetail id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function MediaDetail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<{ alt: string; title: string; folder: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const asset = useQuery({
    queryKey: ['media', 'one', id],
    queryFn: async () => {
      const a = await api<MediaAsset>(`/media/${id}`);
      setForm({ alt: a.alt, title: a.title ?? '', folder: a.folder });
      return a;
    },
    enabled: Boolean(id),
  });
  const save = useMutation({
    mutationFn: () => api(`/media/${id}`, { method: 'PATCH', body: { alt: form!.alt, title: form!.title || null, folder: form!.folder } }),
    onSuccess: () => {
      toast.success('Saved.');
      void qc.invalidateQueries({ queryKey: ['media'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => api(`/media/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Deleted.');
      setConfirm(false);
      onClose();
      void qc.invalidateQueries({ queryKey: ['media'] });
    },
    onError: (e) => {
      setConfirm(false);
      toast.error(errorMessage(e));
    },
  });
  const a = asset.data;
  return (
    <Drawer
      open={Boolean(id)}
      onClose={onClose}
      title={a?.fileName ?? 'File'}
      size="lg"
      footer={
        <div className="flex justify-between gap-2">
          <Button variant="outline" className="text-danger" onClick={() => setConfirm(true)} disabled={!a}>
            <Trash2 className="size-4" aria-hidden /> Delete
          </Button>
          <Button onClick={() => save.mutate()} disabled={!form || save.isPending}>
            {save.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />} Save
          </Button>
        </div>
      }
    >
      <ConfirmDialog open={confirm} title="Delete this file?" confirmLabel="Delete" danger pending={remove.isPending} onCancel={() => setConfirm(false)} onConfirm={() => remove.mutate()}>
        It is removed from storage. Files still used by content cannot be deleted.
      </ConfirmDialog>
      {!a || !form ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (
        <div className="flex flex-col gap-4">
          <MediaThumb asset={a} className="max-h-80 w-full rounded-xl border object-contain" />
          <p className="text-xs text-muted">
            {a.mimeType} · {formatBytes(a.sizeBytes)}
            {a.width ? ` · ${a.width}×${a.height}` : ''} · uploaded {formatDateTime(a.createdAt)}
            {a.uploadedBy ? ` by ${a.uploadedBy.fullName}` : ''}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void navigator.clipboard.writeText(a.url);
                toast.success('Link copied.');
              }}
            >
              <Copy className="size-4" aria-hidden /> Copy link
            </Button>
            <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-sm hover:bg-surface-muted">
              <ExternalLink className="size-4" aria-hidden /> Open
            </a>
          </div>
          {a.kind === 'image' && (
            <Field label="Alt text" required hint="Describe what the image shows, for screen readers and search engines.">
              <Input value={form.alt} maxLength={250} onChange={(e) => setForm({ ...form, alt: e.target.value })} />
            </Field>
          )}
          <Field label="Title">
            <Input value={form.title} maxLength={120} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label="Folder" hint="Optional, e.g. properties or cities.">
            <Input value={form.folder} maxLength={60} onChange={(e) => setForm({ ...form, folder: e.target.value.toLowerCase().replace(/[^a-z0-9/-]/g, '') })} />
          </Field>
          <div>
            <h3 className="mb-1 text-sm font-semibold">Used in</h3>
            {(a.usage ?? []).length === 0 ? (
              <p className="text-sm text-muted">Not used by any content.</p>
            ) : (
              <ul className="flex flex-col gap-1 text-sm">
                {a.usage!.map((u) => (
                  <li key={u.id}>
                    <Link to={`/content/${u.type}/${u.id}`} className="text-primary hover:underline">
                      {u.title}
                    </Link>{' '}
                    <span className="text-muted">({u.type.replace(/_/g, ' ')})</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}
