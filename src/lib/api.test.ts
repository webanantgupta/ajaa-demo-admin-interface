import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, errorMessage } from './api';
import { COMMON_MESSAGES } from './messages';
import { useSessionStore } from '@/stores/session-store';
import type { MeResponse } from './types';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/problem+json' } });

const me: MeResponse = {
  user: { id: 'u1', email: 'a@example.com', fullName: 'A' },
  roles: [],
  permissions: {},
  csrfToken: 'csrf-123',
};

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  useSessionStore.setState({ status: 'signed-in', me, endReason: null });
});
afterEach(() => vi.unstubAllGlobals());

describe('api()', () => {
  it('GETs under /api/v1 with a query string, skipping empty values', async () => {
    fetchMock.mockResolvedValue(json({ ok: true }));
    await api('/leads', { query: { q: 'asha', page: 2, status: '', x: undefined } });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/v1/leads?q=asha&page=2');
    expect(init.method).toBe('GET');
    expect(init.headers['x-csrf-token']).toBeUndefined();
  });

  it('sends the CSRF token and JSON body on writes', async () => {
    fetchMock.mockResolvedValue(json({ id: 1 }));
    await api('/leads', { method: 'POST', body: { name: 'A' } });
    const [, init] = fetchMock.mock.calls[0]!;
    expect(init.headers['x-csrf-token']).toBe('csrf-123');
    expect(init.headers['content-type']).toBe('application/json');
    expect(init.body).toBe('{"name":"A"}');
  });

  it('marks background requests', async () => {
    fetchMock.mockResolvedValue(json({}));
    await api('/notifications/unread-count', { background: true });
    expect(fetchMock.mock.calls[0]![1].headers['x-background-request']).toBe('1');
  });

  it('returns undefined for 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(api('/x', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('throws ApiError with problem details and field errors on 422', async () => {
    fetchMock.mockResolvedValue(
      json({ type: 'about:blank', title: 'Invalid', status: 422, errors: { email: ['Enter a valid email'] } }, 422),
    );
    const err = await api('/x', { method: 'POST', body: {} }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(422);
    expect((err as ApiError).field('email')).toBe('Enter a valid email');
    expect((err as ApiError).field('phone')).toBeUndefined();
  });

  it('turns a network failure into status 0 with a friendly message', async () => {
    fetchMock.mockRejectedValue(new TypeError('failed'));
    const err = (await api('/x').catch((e: unknown) => e)) as ApiError;
    expect(err.status).toBe(0);
    expect(err.message).toBe(COMMON_MESSAGES.networkError);
  });

  it.each([502, 503, 504])('reports %i from the proxy as "server unavailable"', async (status) => {
    fetchMock.mockResolvedValue(new Response('<html>bad gateway</html>', { status, headers: { 'content-type': 'text/html' } }));
    const err = (await api('/x').catch((e: unknown) => e)) as ApiError;
    expect(err.message).toBe(COMMON_MESSAGES.serverUnavailable);
  });

  it('signs the user out on 401', async () => {
    fetchMock.mockResolvedValue(json({ type: 'about:blank', title: 'Unauthorized', status: 401 }, 401));
    await api('/leads').catch(() => undefined);
    expect(useSessionStore.getState().status).toBe('signed-out');
    expect(useSessionStore.getState().endReason).toBe('expired');
  });

  it('does NOT sign out when a wrong sign-in code returns 401', async () => {
    fetchMock.mockResolvedValue(json({ type: 'about:blank', title: 'Invalid code', status: 401 }, 401));
    await api('/auth/verify-otp', { method: 'POST', body: {} }).catch(() => undefined);
    expect(useSessionStore.getState().status).toBe('signed-in');
  });
});

describe('errorMessage', () => {
  const problem = { type: 'about:blank', title: 'Boom', status: 500, detail: 'It broke', requestId: 'req-9' };
  it('adds the request reference for server errors only', () => {
    expect(errorMessage(new ApiError(problem))).toBe('It broke (reference req-9)');
    expect(errorMessage(new ApiError({ ...problem, status: 400 }))).toBe('It broke');
  });
  it('falls back to a generic message for unknown errors', () => {
    expect(errorMessage(new Error('x'))).toBe(COMMON_MESSAGES.unexpected);
    expect(errorMessage('x')).toBe(COMMON_MESSAGES.unexpected);
  });
});
