import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LeadDetailPage } from './lead-detail-page';

const apiMock = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<typeof import('@/lib/api')>()), api: apiMock }));

const lead = (o: Record<string, unknown> = {}) => ({
  id: '7cac5594-c00a-40f6-ad48-d197e4d1e417', number: 12, displayNumber: 'LD-000012', name: 'Ananya Rao', email: null, phone: '+919876543210',
  company: null, country: 'India', state: null, city: 'Lucknow', requirement: null, interests: ['Plots'], projectSlug: 'gomti-greens', projectName: 'Gomti Greens',
  projectId: null, formData: null, topic: 'enquiry', message: null, source: 'property-enquiry', status: 'new', ownerId: null, owner: null, tags: [],
  pageUrl: null, referrer: null, utmSource: null, utmMedium: null, utmCampaign: null, utmTerm: null, utmContent: null, gclid: null, gbraid: null, wbraid: null,
  consentAt: null, userAgent: null, submissions: 1,
  lastSubmittedAt: '2026-12-06T10:00:00Z', createdAt: '2026-12-06T10:00:00Z', updatedAt: '2026-12-06T10:00:00Z', notes: [], activities: [], ...o,
});

function show() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/leads/7cac5594-c00a-40f6-ad48-d197e4d1e417']}>
        <Routes>
          <Route path="/leads/:id" element={<LeadDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('LeadDetailPage', () => {
  beforeEach(() => apiMock.mockReset());

  it('shows the property, where the enquiry came from and the message', async () => {
    apiMock.mockResolvedValue(lead({ message: 'Call after 6 pm', requirement: '3 & 4 BHK Apartments', activities: [{ id: 'a1', type: 'created', data: { source: 'property-enquiry' }, actor: null, createdAt: '2026-12-06T10:00:00Z' }] }));
    show();
    expect(await screen.findByText('Gomti Greens')).toBeInTheDocument();
    expect(screen.getByText('Call after 6 pm')).toBeInTheDocument();
    expect(screen.getByText('Property: Enquire button')).toBeInTheDocument();
    expect(screen.getByText('Enquiry received (Property: Enquire button)')).toBeInTheDocument();
  });
});
