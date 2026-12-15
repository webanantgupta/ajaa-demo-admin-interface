import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeResponse } from '@/lib/types';
import { useSessionStore } from '@/stores/session-store';
import { CrashReportsPage } from './crash-reports-page';

// The first render of the table can take longer than the default 1 s on a busy machine.
configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

const apiMock = vi.hoisted(() => vi.fn());
// jsdom has no ResizeObserver; the data table measures its columns with one.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<typeof import('@/lib/api')>()), api: apiMock }));

const group = (id: string, title: string) => ({
  id, source: 'worker', title, status: 'open', count: 3, usersAffected: 0, firstSeenAt: '2026-12-07T10:00:00Z', lastSeenAt: '2026-12-07T11:00:00Z',
  resolvedAt: null, resolutionNote: null, regressedAt: null,
});
const ids = ['5b0e1c9e-0000-4000-8000-000000000001', '5b0e1c9e-0000-4000-8000-000000000002'];

function signIn(permissions: MeResponse['permissions']) {
  useSessionStore.getState().setMe({ user: { id: 'u', email: 'boss@example.com', fullName: 'Boss' }, roles: [], permissions, csrfToken: 'c' });
}
function show() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/crash-reports']}>
        <CrashReportsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('CrashReportsPage: bulk actions', () => {
  beforeEach(() => {
    apiMock.mockReset();
    apiMock.mockImplementation((path: string) => {
      if (path === '/crash-reports') {
        return Promise.resolve({ items: [group(ids[0]!, 'Job mail.send failed: A'), group(ids[1]!, 'Job mail.send failed: B')], total: 60, page: 1, pageSize: 25, counts: { all: 60, open: 60, resolved: 0 } });
      }
      return Promise.resolve(path.endsWith('/delete') ? { deleted: 60 } : { updated: 1 });
    });
  });

  it('marks the ticked reports resolved', async () => {
    signIn({ 'audit.read': 'all' });
    show();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Select “Job mail.send failed: A”/ }));
    expect(screen.getByText('1 selected')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Mark resolved/ }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/crash-reports/bulk/status', { method: 'POST', body: { ids: [ids[0]], status: 'resolved' } }));
    // Deleting needs crashes.delete.
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument();
  });

  it('selects every matching report across pages and deletes them after confirming', async () => {
    signIn({ 'audit.read': 'all', 'crashes.delete': 'all' });
    show();
    await screen.findByRole('checkbox', { name: /Select “Job mail.send failed: A”/ }); // rows loaded
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select all 60 matching' }));
    expect(screen.getByText(/60 selected/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Delete/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete 60 crash reports?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/crash-reports/bulk/delete', { method: 'POST', body: { all: true, filter: { status: 'open', source: undefined, q: undefined } } }),
    );
  });

  it('clears every report, ignoring the filters, only after confirming', async () => {
    signIn({ 'audit.read': 'all', 'crashes.delete': 'all' });
    show();
    const button = await screen.findByRole('button', { name: 'Clear all' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    const dialog = await screen.findByRole('alertdialog', { name: 'Clear all 60 crash reports?' });
    expect(apiMock).not.toHaveBeenCalledWith('/crash-reports/bulk/delete', expect.anything());
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clear all' }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/crash-reports/bulk/delete', { method: 'POST', body: { all: true, filter: {} } }));
  });
});
