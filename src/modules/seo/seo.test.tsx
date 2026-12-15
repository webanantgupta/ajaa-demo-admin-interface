import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchSnippet } from './search-snippet';
import { SeoHealthPage } from './seo-health-page';

const apiMock = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<typeof import('@/lib/api')>()), api: apiMock }));

describe('SearchSnippet', () => {
  it('shows the title, Google-style address and counts, and cuts long text like Google', () => {
    render(<SearchSnippet siteName="AJAA Realty Solutions" url="https://example.com/property/gomti-greens" title={'A'.repeat(70)} description="Short" />);
    expect(screen.getByText('example.com › property › gomti-greens')).toBeInTheDocument();
    expect(screen.getByText('Title 70/60')).toHaveClass('text-danger');
    expect(screen.getByText(/^A+ …$/).textContent!.length).toBeLessThanOrEqual(61);
  });

  it('says when the website writes the text and when the page is hidden', () => {
    render(<SearchSnippet siteName="AJAA Realty Solutions" url="https://example.com/x" title="" description="" autoTitle="Automatic title" autoDescription="Automatic description" noindex />);
    expect(screen.getByText('Automatic title')).toBeInTheDocument();
    expect(screen.getByText('Title: automatic')).toBeInTheDocument();
    expect(screen.getByText('Hidden from search engines')).toBeInTheDocument();
  });
});

describe('SeoHealthPage', () => {
  beforeEach(() => apiMock.mockReset());

  it('lists pages that need work first, and filters to all pages', async () => {
    const row = (o: Record<string, unknown>) => ({ type: 'project', typeLabel: 'Property', publishedAt: null, hasUnpublishedChanges: false, title: null, titleAuto: true, description: null, descriptionAuto: true, noindex: false, canonical: null, inSitemap: true, issues: [], ...o });
    apiMock.mockResolvedValue({
      generatedAt: '2026-12-06T10:00:00Z',
      summary: { pages: 2, indexable: 2, errors: 1, warnings: 0, redirects: 4 },
      rows: [
        row({ id: 'a', name: 'Clean Project', url: '/property/clean' }),
        row({ id: 'b', name: 'Bad Canonical', url: '/property/bad', issues: [{ level: 'error', code: 'canonical-offsite', message: 'Canonical URL is not a page of this website.' }] }),
      ],
    });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <SeoHealthPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByText('Bad Canonical')).toBeInTheDocument();
    expect(apiMock).toHaveBeenCalledWith('/cms/seo');
    expect(screen.queryByText('Clean Project')).not.toBeInTheDocument();
    expect(screen.getByText('Canonical URL is not a page of this website.')).toBeInTheDocument();
    const fix = screen.getByText('To fix').parentElement!;
    expect(within(fix).getByText('1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'All pages' }));
    expect(screen.getByText('Clean Project')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bad Canonical' })).toHaveAttribute('href', '/content/project/b');
  });
});
