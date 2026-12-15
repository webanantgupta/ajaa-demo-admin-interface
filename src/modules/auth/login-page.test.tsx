import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { AUTH_MESSAGES } from '@/lib/auth-constants';
import { LoginPage, parseSignIn } from './login-page';

const apiMock = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<typeof import('@/lib/api')>()), api: apiMock }));

function show() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('parseSignIn', () => {
  it('joins a username with the picked company domain', () => {
    expect(parseSignIn('Asha.Rao', 'upgrate.in')).toEqual({ username: 'asha.rao', domain: 'upgrate.in' });
  });
  it('passes a full address on any domain to the API, which decides', () => {
    expect(parseSignIn('owner@gmail.com', 'gmail.com')).toEqual({ username: 'owner', domain: 'gmail.com' });
    expect(parseSignIn('ops@upgrate.in', 'gmail.com')).toEqual({ username: 'ops', domain: 'upgrate.in' });
  });
  it('rejects a malformed address', () => {
    expect(parseSignIn('a@b', 'gmail.com')).toHaveProperty('error');
    expect(parseSignIn('a@bad domain.com', 'gmail.com')).toHaveProperty('error');
  });
});

describe('LoginPage', () => {
  beforeEach(() => {
    apiMock.mockReset();
    // No session yet: /me answers 401, so the form shows.
    apiMock.mockImplementation((path: string) =>
      path === '/me' ? Promise.reject(new ApiError({ type: 'about:blank', title: 'Unauthorized', status: 401 })) : Promise.resolve({ challengeId: 'c', expiresInSeconds: 600, resendAfterSeconds: 60 }),
    );
  });

  it('offers both company domains, the restricted-access notice, and no request-access link', async () => {
    show();
    const domain = await screen.findByRole('combobox', { name: 'Email domain' });
    fireEvent.click(domain);
    expect((await screen.findAllByRole('option')).map((o) => o.textContent?.trim())).toEqual(['gmail.com', 'upgrate.in']);
    fireEvent.keyDown(domain, { key: 'Escape' });
    expect(screen.getByText(/Access is restricted to authorised AJAA Realty Solutions staff\. Sign-in activity is logged\./)).toBeInTheDocument();
    expect(screen.queryByText(/Request access/)).not.toBeInTheDocument();
    const accept = screen.getByRole('checkbox', { name: /I accept the Terms of Use and Privacy Policy/ }).closest('label')!;
    expect(within(accept).getByRole('link', { name: 'Terms of Use' })).toHaveAttribute('href', '/terms');
    expect(within(accept).getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
  });

  it('sends no code until the Terms of Use and Privacy Policy are accepted', async () => {
    show();
    fireEvent.change(await screen.findByLabelText('Email address'), { target: { value: 'asha' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    expect(await screen.findByText(AUTH_MESSAGES.termsRequired)).toBeInTheDocument();
    expect(apiMock).not.toHaveBeenCalledWith('/auth/request-otp', expect.anything());

    fireEvent.click(screen.getByRole('checkbox', { name: /I accept the Terms of Use and Privacy Policy/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    expect(await screen.findByText('Enter verification code')).toBeInTheDocument();
    expect(apiMock).toHaveBeenCalledWith('/auth/request-otp', { method: 'POST', body: { email: 'asha@gmail.com' } });
  });
});
