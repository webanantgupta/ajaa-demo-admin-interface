import { beforeEach, describe, expect, it } from 'vitest';
import type { MeResponse } from '@/lib/types';
import { hasPermission, permissionScope, useSessionStore } from './session-store';

const me: MeResponse = {
  user: { id: 'u1', email: 'a@example.com', fullName: 'A' },
  roles: [{ key: 'sales', name: 'Sales' }],
  permissions: { 'leads.read': 'own' } as MeResponse['permissions'],
  csrfToken: 't',
};

beforeEach(() => useSessionStore.setState({ status: 'unknown', me: null, endReason: null }));

describe('session store', () => {
  it('starts unknown, becomes signed-in after setMe', () => {
    expect(useSessionStore.getState().status).toBe('unknown');
    useSessionStore.getState().setMe(me);
    expect(useSessionStore.getState().status).toBe('signed-in');
  });

  it('setMe(null) means signed-out', () => {
    useSessionStore.getState().setMe(null);
    expect(useSessionStore.getState().status).toBe('signed-out');
  });

  it('records why an open session ended', () => {
    useSessionStore.getState().setMe(me);
    useSessionStore.getState().signedOut('idle');
    expect(useSessionStore.getState()).toMatchObject({ status: 'signed-out', me: null, endReason: 'idle' });
  });

  it('keeps no end reason when a visitor was never signed in (deep link)', () => {
    useSessionStore.getState().signedOut('expired');
    expect(useSessionStore.getState().endReason).toBeNull();
  });

  it('signing in again clears the end reason', () => {
    useSessionStore.setState({ status: 'signed-out', endReason: 'idle' });
    useSessionStore.getState().setMe(me);
    expect(useSessionStore.getState().endReason).toBeNull();
  });
});

describe('permission helpers', () => {
  it('reports granted and missing permissions and their scope', () => {
    expect(hasPermission(me, 'leads.read' as never)).toBe(true);
    expect(hasPermission(me, 'users.manage' as never)).toBe(false);
    expect(hasPermission(null, 'leads.read' as never)).toBe(false);
    expect(permissionScope(me, 'leads.read' as never)).toBe('own');
    expect(permissionScope(null, 'leads.read' as never)).toBeUndefined();
  });
});
