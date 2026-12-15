import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationBell } from './notification-bell';

const calls: { path: string; method?: string }[] = [];
let items: { id: string; type: string; title: string; body: string | null; link: string | null; readAt: string | null; createdAt: string }[] = [];

vi.mock('@/lib/api', () => ({
  api: vi.fn(async (path: string, options: { method?: string } = {}) => {
    calls.push({ path, method: options.method });
    const unread = () => items.filter((n) => !n.readAt).length;
    if (path === '/notifications/unread-count') return { unread: unread() };
    if (path === '/notifications') return { items, unread: unread() };
    if (path === '/notifications/read-all') {
      items = items.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() }));
      return { unread: 0 };
    }
    throw new Error(`unexpected ${path}`);
  }),
}));

function renderBell() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  calls.length = 0;
  const now = new Date().toISOString();
  items = [
    { id: '1', type: 'lead.new', title: 'New lead: Asha Rao', body: 'Contact message · Rao Retail', link: '/leads/1', readAt: null, createdAt: now },
    { id: '2', type: 'crash.new', title: 'New crash on the website', body: null, link: '/crash-reports', readAt: now, createdAt: now },
  ];
});

describe('notification bell', () => {
  it('opens the notifications in a drawer, filters unread and marks all as read', async () => {
    renderBell();
    const bell = await screen.findByRole('button', { name: 'Notifications, 1 unread' });
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(bell);
    const drawer = await screen.findByRole('dialog', { name: 'Notifications' });
    expect(drawer).toHaveAttribute('aria-modal', 'true');
    await within(drawer).findByText('New lead: Asha Rao');
    expect(within(drawer).getByText('New crash on the website')).toBeInTheDocument();
    expect(within(drawer).getByText('1 unread')).toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole('tab', { name: /Unread/ }));
    expect(within(drawer).queryByText('New crash on the website')).toBeNull();
    expect(within(drawer).getByText('New lead: Asha Rao')).toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole('button', { name: /Mark all as read/ }));
    await waitFor(() => expect(calls).toContainEqual({ path: '/notifications/read-all', method: 'POST' }));
    await within(drawer).findByText('No unread notifications.');
  });

  it('closes on Escape', async () => {
    renderBell();
    fireEvent.click(await screen.findByRole('button', { name: /Notifications/ }));
    await screen.findByRole('dialog', { name: 'Notifications' });
    fireEvent.keyDown(document, { key: 'Escape' });
    // The drawer slides out (kept mounted until its animation ends), and stops being interactive.
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Notifications' }).parentElement).toHaveClass('pointer-events-none'));
  });
});
