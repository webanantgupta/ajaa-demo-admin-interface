import { FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MediaAsset } from '@/lib/types';

/** Thumbnail for a media item: the smallest WebP copy for images, an icon for documents. */
export function MediaThumb({ asset, className }: { asset: MediaAsset; className?: string }) {
  if (asset.kind !== 'image') {
    return (
      <div className={cn('grid place-items-center bg-surface-muted text-muted', className)}>
        <FileText className="size-8" aria-hidden />
      </div>
    );
  }
  const src = asset.variants[0]?.url ?? asset.url;
  return <img src={src} alt="" loading="lazy" className={cn('object-cover', className)} />;
}

export function MediaGrid({
  items,
  selectedId,
  onSelect,
}: {
  items: MediaAsset[];
  selectedId?: string | null;
  onSelect: (a: MediaAsset) => void;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((a) => (
        <li key={a.id}>
          <button
            type="button"
            onClick={() => onSelect(a)}
            aria-pressed={selectedId === a.id}
            className={cn(
              'group flex w-full flex-col overflow-hidden rounded-xl border bg-surface text-left transition-shadow hover:shadow-md',
              selectedId === a.id && 'ring-2 ring-primary',
            )}
          >
            <MediaThumb asset={a} className="aspect-[4/3] w-full" />
            <span className="flex flex-col gap-0.5 p-2">
              <span className="truncate text-xs font-semibold">{a.title || a.fileName}</span>
              <span className={cn('truncate text-[11px]', a.kind === 'image' && !a.alt ? 'font-semibold text-warning' : 'text-muted')}>
                {a.kind === 'image' ? a.alt || 'No alt text' : a.mimeType}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
