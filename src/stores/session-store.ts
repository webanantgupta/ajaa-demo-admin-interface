import type { MeResponse, PermissionKey, PermissionScope } from '@/lib/types';
import { create } from 'zustand';

/**
 * The signed-in admin as reported by `GET /me`. Used only to decide what to show; the API
 * enforces every permission independently. Held in memory only, never in browser storage.
 */
interface SessionState {
  /** `unknown` until the first `/me` call has answered. */
  status: 'unknown' | 'signed-in' | 'signed-out';
  me: MeResponse | null;
  /**
   * Why the last session ended, when it ended in this page view. Set: the next sign-in starts on
   * the dashboard rather than the page the person was on; the login page also explains `idle`.
   */
  endReason: SessionEndReason | null;
  setMe: (me: MeResponse | null) => void;
  signedOut: (reason?: SessionEndReason) => void;
}

/** `logout`: the person signed out; `idle`: no activity for an hour; `expired`: the server ended it. */
export type SessionEndReason = 'logout' | 'idle' | 'expired';

export const useSessionStore = create<SessionState>((set) => ({
  status: 'unknown',
  me: null,
  endReason: null,
  setMe: (me) =>
    set({ me, status: me ? 'signed-in' : 'signed-out', ...(me ? { endReason: null } : {}) }),
  signedOut: (reason = 'expired') =>
    set((s) => ({
      me: null,
      status: 'signed-out',
      // Only a session that was open ends with a reason; a first visit stays a deep link.
      endReason: s.status === 'signed-in' ? reason : s.endReason,
    })),
}));

export function hasPermission(me: MeResponse | null, permission: PermissionKey): boolean {
  return Boolean(me?.permissions[permission]);
}

export function permissionScope(
  me: MeResponse | null,
  permission: PermissionKey,
): PermissionScope | undefined {
  return me?.permissions[permission];
}
