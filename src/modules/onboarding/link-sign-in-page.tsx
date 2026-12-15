import { BRAND } from '@/lib/brand';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { ApiError, api, errorMessage } from '@/lib/api';
import type { MeResponse } from '@/lib/types';
import { useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';
import { fragmentToken, PublicCard } from './public-card';

/**
 * One-click sign-in from a welcome email. The link only opens this page; the
 * person presses the button, so mail scanners that open links never use the link up.
 */
export function LinkSignInPage() {
  const status = useSessionStore((s) => s.status);
  const setMe = useSessionStore((s) => s.setMe);
  const navigate = useNavigate();
  const [token] = useState(fragmentToken);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (status === 'signed-in') return <Navigate to="/dashboard" replace />;

  async function go() {
    setBusy(true);
    setError(undefined);
    try {
      const me = await api<MeResponse>('/auth/link', { method: 'POST', body: { token } });
      // Drop the token from the address bar and history.
      window.history.replaceState(null, '', window.location.pathname);
      setMe(me);
      toast.success(`Welcome, ${me.user.fullName.split(' ')[0]}.`);
      void navigate('/dashboard', { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? (e.field('token') ?? errorMessage(e)) : errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicCard>
      <h1 className="text-2xl font-bold tracking-tight">Sign in</h1>
      {!token ? (
        <p className="mt-2 text-sm text-muted">This link is incomplete. Open it again from the email, or sign in with a code.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">Continue to sign in to the {BRAND.name} admin with the link from your email.</p>
          {error && (
            <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
          <Button className="mt-5 h-10 w-full" onClick={() => void go()} disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Continue
          </Button>
        </>
      )}
      <p className="mt-5 text-center text-sm">
        <Link to="/login" className="font-medium text-primary hover:underline">
          Sign in with an email code instead
        </Link>
      </p>
    </PublicCard>
  );
}
