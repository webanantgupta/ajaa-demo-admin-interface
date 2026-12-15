import { cn } from '@/lib/utils';

/** Google shows about this much; past it the text is cut with “…”. */
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 160;

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).replace(/\s+\S*$/, '')} …` : text);

/** “https://example.com › property › gomti-greens”, as Google writes the address. */
function breadcrumbUrl(url: string) {
  try {
    const u = new URL(url);
    return [u.host, ...u.pathname.split('/').filter(Boolean)].join(' › ');
  } catch {
    return url;
  }
}

function Count({ value, max, label }: { value: number; max: number; label: string }) {
  const tone = value === 0 ? 'text-muted' : value > max ? 'text-danger' : value < max * 0.5 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300';
  return (
    <span className={cn('tabular-nums', tone)}>
      {label} {value}/{max}
    </span>
  );
}

/**
 * How the page could look in Google: title, address and description, with character counts.
 * Empty fields that the website fills automatically show `autoTitle` / `autoDescription`.
 */
export function SearchSnippet({ title, description, url, autoTitle, autoDescription, noindex = false, siteName }: { title: string; description: string; url: string; autoTitle?: string; autoDescription?: string; noindex?: boolean; siteName: string }) {
  const shownTitle = title || autoTitle || '';
  const shownDescription = description || autoDescription || '';
  return (
    <div className="flex flex-col gap-2">
      <div className={cn('rounded-lg border bg-white p-3 font-[arial,sans-serif] dark:bg-surface', noindex && 'opacity-60')} aria-label="Google search result preview">
        <div className="flex items-center gap-2 text-xs text-[#202124] dark:text-muted">
          <span className="grid size-6 place-items-center rounded-full bg-surface-muted text-[10px] font-bold">{siteName.slice(0, 1)}</span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate">{siteName}</span>
            <span className="truncate text-[#4d5156] dark:text-muted">{breadcrumbUrl(url)}</span>
          </span>
        </div>
        <p className={cn('mt-1.5 text-lg leading-snug text-[#1a0dab] dark:text-sky-300', !title && 'italic')}>{cut(shownTitle, TITLE_MAX) || 'No title'}</p>
        <p className={cn('mt-0.5 text-sm leading-normal text-[#4d5156] dark:text-muted', !description && 'italic')}>{cut(shownDescription, DESCRIPTION_MAX) || 'No description: Google picks text from the page.'}</p>
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
        <Count value={title.length} max={TITLE_MAX} label="Title" />
        <Count value={description.length} max={DESCRIPTION_MAX} label="Description" />
        {!title && autoTitle && <span className="text-muted">Title: automatic</span>}
        {!description && autoDescription && <span className="text-muted">Description: automatic</span>}
        {noindex && <span className="font-semibold text-danger">Hidden from search engines</span>}
      </div>
    </div>
  );
}
