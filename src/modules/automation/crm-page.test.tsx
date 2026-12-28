import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NAV_ITEMS } from '@/app/navigation';
import type { MeResponse } from '@/lib/types';
import { useSessionStore } from '@/stores/session-store';
import { CareerLeadsPage } from '../leads/career-leads-page';
import { LeadsPage } from '../leads/leads-page';
import { CrmPage } from './crm-page';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

const apiMock = vi.hoisted(() => vi.fn());
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<typeof import('@/lib/api')>()), api: apiMock }));

const connection = (o: Record<string, unknown> = {}) => ({
  name: 'Ajaa Realty Solution CRM', allowedHosts: ['arconnect.co.in'], connected: true, url: 'https://arconnect.co.in/v1/incoming-leads/x', hasSecret: true, tokenExpiresOn: null,
  enabled: true, autoDaily: true, dailyTime: '20:00', nextRunOn: '2027-01-10', sendFrom: '2026-12-01', defaultProject: 'General enquiry', defaultSource: 'Website',
  health: { ok: true, message: 'Connected.', checkedAt: '2026-12-13T10:00:00Z' }, running: false, lastRun: null,
  counts: { pending: 3, older: 0, queued: 0, sent: 5, failed: 1, rejected: 1 }, ...o,
});
const lead = (o: Record<string, unknown> = {}) => ({
  id: '7cac5594-c00a-40f6-ad48-d197e4d1e417', displayNumber: 'LD-000012', name: 'Ananya Rao', email: 'a@example.com', phone: '+919876543210', company: null, requirement: null,
  projectName: 'Oro', formData: null, topic: 'enquiry', source: 'enquiry-form', status: 'new', owner: null, submissions: 1, transfer: null,
  lastSubmittedAt: '2026-12-06T10:00:00Z', createdAt: '2026-12-06T10:00:00Z', ...o,
});
const list = (items: unknown[]) => ({
  items, total: items.length, page: 1, pageSize: 25, counts: { all: items.length, new: items.length }, categories: { sales: 7, project: 4, other: 3 },
  facets: { location: [], budget: [], source: [], topic: [], project: [], transfer: [{ value: 'sent', count: 2 }] },
});

function show(page: React.ReactElement, permissions: MeResponse['permissions'] = { 'leads.read': 'all', 'automation.manage': 'all' }) {
  useSessionStore.getState().setMe({ user: { id: 'u', email: 'boss@ajaarealty.test', fullName: 'Boss' }, roles: [], permissions, csrfToken: 'c' });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}
/** Answers each path; unknown ones get an empty list (people pickers). */
const answer = (routes: Record<string, unknown>) => apiMock.mockImplementation((path: string) => Promise.resolve(routes[path] ?? []));

describe('Automation → CRM transfer', () => {
  beforeEach(() => apiMock.mockReset());

  it('connects the CRM with the pasted details', async () => {
    answer({ '/automation/crm': { name: 'Ajaa Realty Solution CRM', allowedHosts: ['arconnect.co.in'], connected: false } });
    show(<CrmPage />);
    fireEvent.change(await screen.findByLabelText(/Endpoint address/), { target: { value: 'https://arconnect.co.in/v1/incoming-leads/x' } });
    fireEvent.change(screen.getByLabelText(/Access token/), { target: { value: 'token-token-token-1' } });
    fireEvent.change(screen.getByLabelText(/Signing secret/), { target: { value: 'secret-secret-secret-1' } });
    expect(screen.getByLabelText(/Access token/)).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('switch', { name: 'Send new leads every day' }));
    apiMock.mockResolvedValue(connection());
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/automation/crm', {
        method: 'PUT',
        body: expect.objectContaining({ url: 'https://arconnect.co.in/v1/incoming-leads/x', token: 'token-token-token-1', secret: 'secret-secret-secret-1', autoDaily: true, dailyTime: '20:00', tokenExpiresOn: null }) as unknown,
      }),
    );
    expect(await screen.findByText('Healthy')).toBeInTheDocument();
    expect(screen.getByLabelText(/Access token/)).toHaveValue('');
  });

  it('transfers the waiting leads after confirming', async () => {
    answer({ '/automation/crm': connection(), '/automation/crm/transfer': { queued: 3 } });
    show(<CrmPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Transfer 3 leads/ }));
    expect(apiMock).not.toHaveBeenCalledWith('/automation/crm/transfer', expect.anything());
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Transfer' }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/automation/crm/transfer', { method: 'POST', body: { scope: 'pending' } }));
  });

  it('shows why the connection fails and that the token is expiring', async () => {
    answer({ '/automation/crm': connection({ tokenExpiresOn: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10), health: { ok: false, message: 'This server is not allowed.', checkedAt: null } }) });
    show(<CrmPage />);
    expect(await screen.findByText('Not working')).toBeInTheDocument();
    expect(screen.getByText('This server is not allowed.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/expires in 5 days/);
  });
});

describe('lead lists', () => {
  beforeEach(() => apiMock.mockReset());

  it('shows sales leads with their transfer status and sends one', async () => {
    answer({ '/leads': list([lead({ transfer: { status: 'rejected', attempts: 1, error: 'Email is required.', requestId: null, sentAt: null, updatedAt: '2026-12-06T10:00:00Z' } })]), '/automation/crm/transfer': { queued: 1 } });
    show(<LeadsPage />);
    expect(await screen.findByText('Refused')).toBeInTheDocument();
    expect(apiMock).toHaveBeenCalledWith('/leads', { query: expect.objectContaining({ category: 'sales' }) as unknown });
    fireEvent.click(screen.getByRole('button', { name: /Property enquiries/ }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/leads', { query: expect.objectContaining({ category: 'project' }) as unknown }));
    fireEvent.click(await screen.findByRole('button', { name: /Actions for/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Send to CRM' }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/automation/crm/transfer', { method: 'POST', body: { ids: [lead().id] } }));
  });

  it('lists job applications on their own, linking only web addresses', async () => {
    const career = (o: object) => lead({ topic: 'career', projectName: null, ...o });
    answer({
      '/leads': list([
        career({ name: 'Neha Verma', formData: { opening: 'Sales Executive', resumeUrl: 'https://drive.google.com/x' } }),
        career({ id: '2', name: 'Bad Link', formData: { opening: 'HR', resumeUrl: 'javascript:alert(1)' } }),
      ]),
    });
    show(<CareerLeadsPage />, { 'leads.read': 'all' });
    expect(await screen.findByText('Sales Executive')).toBeInTheDocument();
    expect(apiMock).toHaveBeenCalledWith('/leads', { query: expect.objectContaining({ category: 'career' }) as unknown });
    expect(screen.getAllByRole('link', { name: /^CV of/ })).toHaveLength(1);
    expect(screen.queryByText('CRM transfer')).not.toBeInTheDocument();
  });

  it('has a menu entry for each screen', () => {
    expect(NAV_ITEMS.find((i) => i.to === '/career-leads')).toMatchObject({ group: 'Sales', permission: 'leads.read' });
    expect(NAV_ITEMS.find((i) => i.to === '/automation/crm')).toMatchObject({ group: 'Automation', permission: 'automation.manage' });
  });
});
