/** Must match the API (src/modules/auth/limits.ts). */
export const AUTH_LIMITS = {
  otpLength: 6,
  otpTtlSeconds: 10 * 60,
  otpResendCooldownSeconds: 60,
  otpMaxAttempts: 5,
  /** Header countdown: signed out after this long with no activity. */
  sessionIdleSeconds: 30 * 60,
  /** The "stay signed in?" prompt appears this long before the countdown ends. */
  sessionWarningSeconds: 60,
} as const;
