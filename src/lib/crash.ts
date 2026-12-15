import { clientKeyHeaders } from './client-key';
import { useSessionStore } from '@/stores/session-store';

declare const __BUILD_ID__: string;
const RELEASE = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';
const sent = new Set<string>();

/**
 * Sends a crash to the API (admin → Crash reports; super admins get an email). Never throws,
 * sends each distinct error once per page load and at most 10 per load, so a crash loop
 * cannot flood the server.
 */
export function reportCrash(error: unknown, extra: { componentStack?: string; context?: Record<string, unknown> } = {}): void {
  try {
    const err = error instanceof Error ? error : new Error(typeof error === 'string' ? error : JSON.stringify(error)?.slice(0, 500) ?? 'Unknown error');
    const key = `${err.name}:${err.message}`;
    if (sent.has(key) || sent.size >= 10) return;
    sent.add(key);
    const csrf = useSessionStore.getState().me?.csrfToken;
    void fetch('/api/v1/crash-reports', {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      headers: { 'content-type': 'application/json', ...clientKeyHeaders(), ...(csrf ? { 'x-csrf-token': csrf } : {}) },
      body: JSON.stringify({
        name: err.name.slice(0, 120),
        message: (err.message || 'Unknown error').slice(0, 2000),
        stack: err.stack?.slice(0, 12_000),
        componentStack: extra.componentStack?.slice(0, 8_000),
        url: window.location.href.split('#')[0]!.slice(0, 1000),
        release: RELEASE,
        context: { ...extra.context, screen: `${window.innerWidth}x${window.innerHeight}`, online: navigator.onLine },
      }),
    }).catch(() => undefined);
  } catch {
    // Reporting must never cause another crash.
  }
}
