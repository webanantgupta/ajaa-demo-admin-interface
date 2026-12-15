import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import type { ContentType, EntryStatus } from '@/lib/types';
import type { PillTone } from '@/components/data/status-pill';

export function useContentTypes() {
  return useQuery({ queryKey: ['cms', 'types'], queryFn: () => api<ContentType[]>('/cms/types'), staleTime: 10 * 60_000 });
}

export const ENTRY_STATUS: Record<EntryStatus, { label: string; tone: PillTone }> = {
  draft: { label: 'Draft', tone: 'grey' },
  in_review: { label: 'In review', tone: 'purple' },
  published: { label: 'Published', tone: 'green' },
  archived: { label: 'Archived', tone: 'grey' },
};

/** Public website address (the admin links "View on site" there). */
export const WEBSITE = BRAND.website;
