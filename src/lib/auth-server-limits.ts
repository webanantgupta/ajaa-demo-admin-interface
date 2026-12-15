/** Limits as the API enforces them (backend/src/modules/auth/limits.ts), for the policy pages. */
export const AUTH_LIMITS = {
  otpLength: 6,
  otpTtlSeconds: 10 * 60,
  otpMaxAttempts: 5,
  otpResendCooldownSeconds: 60,
  sessionIdleSeconds: 30 * 60,
  sessionAbsoluteTimeoutSeconds: 12 * 60 * 60,
} as const;
