import type { MeResponse } from '@/lib/types';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { PageSkeleton, Skeleton } from '@/components/data/skeleton';
import { ErrorPage } from '@/components/error-page';
import { ApiError, api } from '@/lib/api';
import { useSessionStore } from '@/stores/session-store';

/** Loads `/me` once, then renders the app for signed-in admins or sends others to sign in. */
export function RequireAuth() {
  const status = useSessionStore((s) => s.status);
  const endReason = useSessionStore((s) => s.endReason);
  const setMe = useSessionStore((s) => s.setMe);
  const location = useLocation();

  const query = useQuery({
    queryKey: ['me'],
    queryFn: () => api<MeResponse>('/me'),
    enabled: status === 'unknown',
    retry: (count, error) => !(error instanceof ApiError && error.status === 401) && count < 2,
  });

  useEffect(() => {
    if (query.data) setMe(query.data);
    else if (query.error instanceof ApiError && query.error.status === 401) setMe(null);
  }, [query.data, query.error, setMe]);

  if (status === 'signed-out') {
    // After a sign-out or timeout the next sign-in starts on the dashboard; only a link opened
    // while signed out (a deep link) comes back to where it pointed.
    if (endReason) return <Navigate to="/login" replace />;
    const next = `${location.pathname}${location.search}`;
    return (
      <Navigate to={next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`} replace />
    );
  }
  if (status === 'unknown') {
    if (query.isError) {
      return <ErrorPage kind={typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : '503'} />;
    }
    return <ShellSkeleton />;
  }
  return <Outlet />;
}

/** The app's layout in skeleton form while the session is checked, so nothing jumps after. */
function ShellSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-dvh flex-col">
      <div className="flex h-16 items-center gap-3 border-b bg-surface px-5">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="ml-auto size-9 rounded-full" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="flex flex-1">
        <div className="hidden w-64 flex-col gap-2 border-r bg-surface p-3 md:flex">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
        <div className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <PageSkeleton cards={2} />
        </div>
      </div>
    </div>
  );
}
