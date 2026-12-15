import { COMMON_MESSAGES } from './messages';
import type { ProblemDetails } from './types';
import { useSessionStore } from '@/stores/session-store';
import { clientKeyHeaders } from './client-key';

/** An API error carrying the server's RFC 9457 problem details. */
export class ApiError extends Error {
  constructor(readonly problem: ProblemDetails) {
    super(problem.detail ?? problem.title);
  }

  get status(): number {
    return this.problem.status;
  }

  /** First message for a form field, if the server reported one. */
  field(name: string): string | undefined {
    return this.problem.errors?.[name]?.[0];
  }
}

type Query = Record<string, string | number | undefined>;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  /**
   * Polling the app does on its own (bell, chat lists): sends `x-background-request: 1`, so the
   * server neither extends nor rotates the session, and it does not count as activity for the
   * idle heartbeat. A 401 still signs the user out.
   */
  background?: boolean;
}

function withQuery(path: string, query?: Query): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

/**
 * Calls the AJAA API (same origin). Sends the CSRF token on state-changing requests and
 * signs the user out locally when the server says the session has ended.
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { accept: 'application/json', ...clientKeyHeaders() };
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  const csrf = useSessionStore.getState().me?.csrfToken;
  if (method !== 'GET' && csrf) headers['x-csrf-token'] = csrf;
  if (options.background) headers['x-background-request'] = '1';

  let res: Response;
  try {
    res = await fetch(withQuery(`/api/v1${path}`, options.query), {
      method,
      headers,
      credentials: 'same-origin',
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError({
      type: 'about:blank',
      title: 'Network error',
      status: 0,
      detail: COMMON_MESSAGES.networkError,
    });
  }

  if (res.status === 204) {
    if (!options.background) markServerContact();
    return undefined as T;
  }
  const isJson = /json/.test(res.headers.get('content-type') ?? '');
  const data: unknown = isJson ? await res.json() : undefined;
  if (res.ok) {
    if (!options.background) markServerContact();
    return data as T;
  }

  const problem: ProblemDetails =
    data && typeof data === 'object' && 'status' in data
      ? (data as ProblemDetails)
      : res.status === 502 || res.status === 503 || res.status === 504
        ? {
            // The API is down or restarting (e.g. mid-deploy) and the proxy answered instead.
            type: 'about:blank',
            title: 'Server unavailable',
            status: res.status,
            detail: COMMON_MESSAGES.serverUnavailable,
          }
        : { type: 'about:blank', title: res.statusText || 'Error', status: res.status };
  if (res.status === 401 && path !== '/auth/verify-otp') {
    useSessionStore.getState().signedOut('expired');
  }
  throw new ApiError(problem);
}

let lastServerContact = 0;
/**
 * Any answered foreground request extends the server session, so the idle heartbeat can skip a
 * ping. Background requests do not extend it, so they are not counted.
 */
function markServerContact() {
  lastServerContact = Date.now();
}
export function msSinceServerContact(): number {
  return lastServerContact ? Date.now() - lastServerContact : Number.POSITIVE_INFINITY;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const base = error.message;
    return error.problem.requestId && error.status >= 500
      ? `${base} (reference ${error.problem.requestId})`
      : base;
  }
  return COMMON_MESSAGES.unexpected;
}
