import type { ReactNode } from 'react';
import { Forbidden } from '@/components/forbidden';
import type { PermissionKey } from '@/lib/types';
import { hasPermission, useSessionStore } from '@/stores/session-store';

/** Shows the page only to admins holding `permission` (the API enforces it again). */
export function RequirePermission({ permission, children }: { permission: PermissionKey; children: ReactNode }) {
  const me = useSessionStore((s) => s.me);
  return hasPermission(me, permission) ? children : <Forbidden />;
}
