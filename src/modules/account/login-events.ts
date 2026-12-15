import type { PillTone } from '@/components/data/status-pill';

/** Sign-in events (same keys as the API's LOGIN_EVENTS). */
export const LOGIN_EVENTS = ['otp_requested', 'otp_request_throttled', 'otp_verified', 'otp_failed', 'otp_locked', 'logout', 'session_revoked'] as const;

export const LOGIN_EVENT_LABEL: Record<string, string> = {
  otp_requested: 'Code requested',
  otp_request_throttled: 'Code request throttled',
  otp_verified: 'Signed in',
  otp_failed: 'Incorrect code',
  otp_locked: 'Code locked after too many attempts',
  logout: 'Signed out',
  session_revoked: 'Session revoked',
};

export const LOGIN_EVENT_PILL: Record<string, PillTone> = {
  otp_requested: 'blue',
  otp_request_throttled: 'amber',
  otp_verified: 'green',
  otp_failed: 'orange',
  otp_locked: 'red',
  logout: 'grey',
  session_revoked: 'grey',
};
