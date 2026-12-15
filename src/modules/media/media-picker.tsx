import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Search, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api, errorMessage } from '@/lib/api';
import type { ImageValue, MediaAsset, MediaList } from '@/lib/types';
import { uploadMedia } from '@/lib/upload';
import { toast } from '@/stores/toast-store';
import { MediaGrid } from './media-grid';

/** Choose (or upload) an image, or a PDF (kind="document"), for a content field. Each needs alt text / a title first. */
export function MediaPicker({ open, onClose, onPick, kind = 'image' }: { open: boolean; onClose: () => void; onPick: (v: ImageValue) => void; kind?: 'image' | 'document' }) {
  const doc = kind === 'document';
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<MediaAsset | null>(null);
  const [alt, setAlt] = useState('');
  const [busy, setBusy] = useState(false);

  const media = useQuery({
    queryKey: ['media', 'picker', kind, q],
    queryFn: () => api<MediaList>('/media', { query: { kind, q: q || undefined, pageSize: 60 } }),
    enabled: open,
    placeholderData: keepPreviousData,
  });

  function select(a: MediaAsset) {
    setSelected(a);
    setAlt(a.alt);
  }

  async function upload(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const a = await uploadMedia(file);
      void qc.invalidateQueries({ queryKey: ['media'] });
      select(a);
      toast.success('Uploaded. Add alt text, then use it.');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function use() {
    if (!selected) return;
    const text = alt.trim();
    if (!text) {
      toast.error(doc ? 'Give the file a title.' : 'Describe the image for people who cannot see it (alt text).');
      return;
    }
    setBusy(true);
    try {
      if (text !== selected.alt) await api(`/media/${selected.id}`, { method: 'PATCH', body: { alt: text } });
      onPick({ id: selected.id, url: selected.url, alt: text });
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={doc ? 'Choose a file' : 'Choose an image'}
      description="From the media library, or upload a new one. Uploaded files are public."
      size="xl"
      footer={
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Field label={doc ? 'Title' : 'Alt text'} required className="min-w-64 flex-1" hint={selected ? undefined : doc ? 'Select a file first.' : 'Select an image first.'}>
            <Input value={alt} maxLength={250} disabled={!selected} onChange={(e) => setAlt(e.target.value)} placeholder={doc ? 'e.g. Gomti Greens brochure' : 'What the image shows'} />
          </Field>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => void use()} disabled={!selected || busy}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {doc ? 'Use file' : 'Use image'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input className="pl-9" type="search" placeholder={doc ? 'Search files' : 'Search images'} value={q} onChange={(e) => setQ(e.target.value)} aria-label={doc ? 'Search files' : 'Search images'} />
          </label>
          <input ref={fileRef} type="file" accept={doc ? 'application/pdf' : 'image/jpeg,image/png,image/webp,image/gif,image/avif'} className="hidden" onChange={(e) => void upload(e.target.files)} />
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={busy}>
            <Upload className="size-4" aria-hidden /> Upload
          </Button>
        </div>
        {media.isPending ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : (media.data?.items.length ?? 0) === 0 ? (
          <p className="text-sm text-muted">{doc ? 'No PDFs yet. Upload one.' : 'No images yet. Upload one.'}</p>
        ) : (
          <MediaGrid items={media.data!.items} selectedId={selected?.id} onSelect={select} />
        )}
      </div>
    </Drawer>
  );
}
