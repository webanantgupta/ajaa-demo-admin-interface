import { ApiError } from './api';
import type { MediaAsset, ProblemDetails } from './types';
import { useSessionStore } from '@/stores/session-store';
import { clientKeyHeaders } from './client-key';

/** Multipart upload to /media (the JSON `api()` helper cannot send files). */
export async function uploadMedia(file: File, fields: { alt?: string; folder?: string } = {}): Promise<MediaAsset> {
  const form = new FormData();
  form.append('file', file);
  if (fields.alt) form.append('alt', fields.alt);
  if (fields.folder) form.append('folder', fields.folder);
  const csrf = useSessionStore.getState().me?.csrfToken;
  const res = await fetch('/api/v1/media', {
    method: 'POST',
    body: form,
    credentials: 'same-origin',
    headers: { accept: 'application/json', ...clientKeyHeaders(), ...(csrf ? { 'x-csrf-token': csrf } : {}) },
  });
  const data: unknown = /json/.test(res.headers.get('content-type') ?? '') ? await res.json() : undefined;
  if (!res.ok) {
    if (res.status === 401) useSessionStore.getState().signedOut('expired');
    throw new ApiError(
      data && typeof data === 'object' && 'status' in data
        ? (data as ProblemDetails)
        : { type: 'about:blank', title: 'Upload failed', status: res.status, detail: res.status === 413 ? 'The file is too large.' : 'The upload failed.' },
    );
  }
  return data as MediaAsset;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
