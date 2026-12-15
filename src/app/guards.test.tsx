import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeResponse } from '@/lib/types';
import { useSessionStore } from '@/stores/session-store';
import { RequireAuth } from './require-auth';
import { RequirePermission } from './require-permission';

const apiMock = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<typeof import('@/lib/api')>()), api: apiMock }));

const me: MeResponse = {
  user: { id: 'u1', email: 'a@example.com', fullName: 'Asha' },
  roles: [],
  permissions: { 'leads.read': 'all' } as MeResponse['permissions'],
  csrfToken: 't',
};

beforeEach(() => {
  apiMock.mockReset();
  useSessionStore.setState({ status: 'unknown', me: null, endReason: null });
});

function renderAuth(path = '/leads?x=1') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<div>login page</div>} />
          <Route element={<RequireAuth />}>
            <Route path="*" element={<div>secret app</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('RequireAuth', () => {
  it('shows the app once /me answers', async () => {
    apiMock.mockResolvedValue(me);
    renderAuth();
    expect(await screen.findByText('secret app')).toBeInTheDocument();
    expect(useSessionStore.getState().status).toBe('signed-in');
  });

  it('sends a signed-out visitor to the login page and never renders the app', async () => {
    const { ApiError } = await import('@/lib/api');
    apiMock.mockRejectedValue(new ApiError({ type: 'about:blank', title: 'Unauthorized', status: 401 }));
    renderAuth();
    expect(await screen.findByText('login page')).toBeInTheDocument();
    expect(screen.queryByText('secret app')).toBeNull();
  });

  it('shows an error page (not the app) when the server is unreachable', { timeout: 15000 }, async () => {
    const { ApiError } = await import('@/lib/api');
    apiMock.mockRejectedValue(new ApiError({ type: 'about:blank', title: 'down', status: 503 }));
    renderAuth();
    // The guard retries twice (1s + 2s back-off) before giving up.
    expect(await screen.findByText(/can.t reach the server/, {}, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.queryByText('secret app')).toBeNull();
    expect(screen.queryByText('login page')).toBeNull();
  });
});

describe('RequirePermission', () => {
  it('renders children when the admin holds the permission', () => {
    useSessionStore.getState().setMe(me);
    render(
      <MemoryRouter>
        <RequirePermission permission={'leads.read' as never}>
          <p>leads screen</p>
        </RequirePermission>
      </MemoryRouter>,
    );
    expect(screen.getByText('leads screen')).toBeInTheDocument();
  });

  it('shows the forbidden page when the permission is missing', () => {
    useSessionStore.getState().setMe(me);
    render(
      <MemoryRouter>
        <RequirePermission permission={'users.manage' as never}>
          <p>users screen</p>
        </RequirePermission>
      </MemoryRouter>,
    );
    expect(screen.queryByText('users screen')).toBeNull();
  });
});
