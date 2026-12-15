import { z } from 'zod';
import { AUTH_LIMITS } from './auth-limits';

/**
 * Email domains offered in the sign-in picker: VITE_EMAIL_DOMAINS, the same list as the API's
 * ALLOWED_EMAIL_DOMAINS. Only a suggestion: the API decides who may sign in, and a full address on
 * another domain is still sent (its SUPER_ADMIN_EMAIL may use any domain).
 */
export const COMPANY_EMAIL_DOMAINS: readonly string[] = (import.meta.env.VITE_EMAIL_DOMAINS || 'gmail.com,upgrate.in')
  .split(',')
  .map((d: string) => d.trim().toLowerCase())
  .filter(Boolean);
export type CompanyEmailDomain = string;
export const COMPANY_EMAIL_DOMAIN: CompanyEmailDomain = COMPANY_EMAIL_DOMAINS[0] ?? 'gmail.com';
export { AUTH_LIMITS };

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const AUTH_MESSAGES = {
  usernameInvalid: 'Enter your email address',
  domainNotAllowed: `Use your ${COMPANY_EMAIL_DOMAINS.map((d) => `@${d}`).join(' or ')} address`,
  otpRequestThrottled: 'Too many sign-in codes requested. Wait before trying again.',
  codeSent: (email: string, minutes: number, length: number = AUTH_LIMITS.otpLength) =>
    `We sent a ${length}-digit code to ${email}. It expires in ${minutes} ${plural(minutes, 'minute', 'minutes')}.`,
  codeResent: 'A new code has been sent. The previous code no longer works.',
  otpInvalidFormat: (length: number = AUTH_LIMITS.otpLength) => `Enter the ${length}-digit code`,
  otpLocked: 'Too many wrong codes. Request a new one.',
  otpExpired: 'This code has expired. Request a new one.',
  signedIn: 'Signed in successfully.',
  termsRequired: 'Accept the Terms of Use and Privacy Policy to continue.',
} as const;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9])?$/, AUTH_MESSAGES.usernameInvalid)
  .refine((v) => !v.includes('..'), AUTH_MESSAGES.usernameInvalid);

export const signInDomainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((d) => COMPANY_EMAIL_DOMAINS.includes(d), AUTH_MESSAGES.domainNotAllowed);

/** The domain of a typed full address: any well-formed domain (the API checks who may sign in). */
export const emailDomainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/, 'Enter a valid email address');

export const otpSchema = (length: number = AUTH_LIMITS.otpLength) => z
  .string()
  .trim()
  // Not `new RegExp(`^\d…`)`: inside a template string "\d" silently becomes "d", which made
  // every real code fail with "Enter the 6-digit code".
  .refine((v) => v.length === length && /^[0-9]+$/.test(v), AUTH_MESSAGES.otpInvalidFormat(length));
