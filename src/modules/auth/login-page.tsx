import { BRAND } from '@/lib/brand';
import { AUTH_LIMITS, AUTH_MESSAGES, COMPANY_EMAIL_DOMAINS, emailDomainSchema, otpSchema, signInDomainSchema, usernameSchema } from '@/lib/auth-constants';
import type { MeResponse } from '@/lib/types';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Loader2, Lock } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { AuthLayout, BrandLogo } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { toCompanyDomain } from '@/components/ui/domain-select';
import { FormError } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { ApiError, api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';

interface RequestOtpResponse {
  challengeId: string;
  /** Digits in the code; 6 when the API does not say. */
  codeLength?: number;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

interface Challenge extends RequestOtpResponse {
  username: string;
  domain: string;
  issuedAt: number;
}

const INVALID_EMAIL = 'Enter a valid email address';

/**
 * What was typed in the email box: a company username (the domain comes from the picker), or a
 * full address on any domain (the API decides who may sign in). Returns the parts to send, or the
 * message to show.
 */
export function parseSignIn(
  typed: string,
  pickedDomain: string,
): { username: string; domain: string } | { error: string } {
  const value = typed.trim().toLowerCase();
  const at = value.lastIndexOf('@');
  if (at === -1) {
    const parsed = usernameSchema.safeParse(value);
    return parsed.success
      ? { username: parsed.data, domain: pickedDomain }
      : { error: parsed.error.issues[0]?.message ?? AUTH_MESSAGES.usernameInvalid };
  }
  const username = usernameSchema.safeParse(value.slice(0, at));
  const domain = emailDomainSchema.safeParse(value.slice(at + 1));
  return username.success && domain.success
    ? { username: username.data, domain: domain.data }
    : { error: INVALID_EMAIL };
}

const isCompanyDomain = (d: string | null) =>
  COMPANY_EMAIL_DOMAINS.includes(d ?? '');

/** Only same-app paths, so `?next=` cannot send the user to another site. */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')
    ? next
    : '/';
}

function useSecondsLeft(until: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until === null) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [until]);
  return until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000));
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Bordered box shared by the email and code inputs; turns red when the field has an error. */
const inputBox =
  'flex h-10 w-full items-stretch overflow-hidden rounded-md border bg-surface transition-shadow focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25';

/** The sign-in card: brand band on top, then the current step, then the restricted-access notice. */
function SignInCard({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-surface shadow-lg">
      {/* Dark in both themes, so the gold logo stays readable. */}
      <div className="flex justify-center bg-sidebar px-5 py-4 text-sidebar-foreground">
        <BrandLogo className="h-24" />
      </div>
      <div className="px-5 py-6 sm:px-7">
        {children}
        <p className="mt-6 flex items-start gap-2 rounded-md border bg-surface-muted px-3 py-2.5 text-xs leading-relaxed text-muted">
          <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>Access is restricted to authorised {BRAND.name} staff. Sign-in activity is logged.</span>
        </p>
      </div>
    </div>
  );
}

/** Error (red) or hint (muted) under an input, with the ids the input's aria-describedby uses. */
function FieldMessage({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) {
    return (
      <p id={`${id}-error`} className="text-sm text-danger">
        {error}
      </p>
    );
  }
  return hint ? (
    <p id={`${id}-hint`} className="text-xs text-muted">
      {hint}
    </p>
  ) : null;
}

export function LoginPage() {
  const status = useSessionStore((s) => s.status);
  const endReason = useSessionStore((s) => s.endReason);
  const setMe = useSessionStore((s) => s.setMe);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const fieldId = useId();

  // Opening /login (typed, bookmarked, or Back from the app) while still signed in: check the
  // session cookie once and, if it is valid, go to the app instead of showing the form.
  const existing = useQuery({
    queryKey: ['me', 'login-check'],
    queryFn: () => api<MeResponse>('/me'),
    enabled: status === 'unknown',
    retry: false,
    staleTime: 0,
  });
  useEffect(() => {
    if (existing.data) setMe(existing.data);
  }, [existing.data, setMe]);

  // Links in onboarding emails carry `?username=` (and `&domain=`). Only fill it in; the person
  // still presses "Send code", so a mail scanner opening the link never sends a sign-in email.
  // A client user's link names their own domain, so the box gets their full address.
  const [username, setUsername] = useState(() => {
    const name = usernameSchema.safeParse(params.get('username') ?? '').data ?? '';
    const linkDomain = params.get('domain');
    if (!name || !linkDomain || isCompanyDomain(linkDomain)) return name;
    const domain = signInDomainSchema.safeParse(linkDomain);
    return domain.success ? `${name}@${domain.data}` : name;
  });
  const [domain, setDomain] = useState(() => toCompanyDomain(params.get('domain')));
  const [otp, setOtp] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsError, setTermsError] = useState<string>();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [fieldError, setFieldError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const codeLength = challenge?.codeLength ?? AUTH_LIMITS.otpLength;
  const otpRef = useRef<HTMLInputElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const termsRef = useRef<HTMLInputElement>(null);

  const expiresIn = useSecondsLeft(
    challenge ? challenge.issuedAt + challenge.expiresInSeconds * 1000 : null,
  );
  const resendIn = useSecondsLeft(
    challenge ? challenge.issuedAt + challenge.resendAfterSeconds * 1000 : retryAt,
  );

  useEffect(() => {
    if (challenge) otpRef.current?.focus();
  }, [challenge]);

  if (status === 'signed-in') return <Navigate to={next} replace />;
  if (status === 'unknown' && existing.isPending) {
    return (
      <div
        role="status"
        aria-label="Checking your session"
        className="grid min-h-dvh place-items-center"
      >
        <Loader2 className="size-6 animate-spin text-muted" aria-hidden />
      </div>
    );
  }

  function clearErrors() {
    setFormError(undefined);
    setFieldError(undefined);
    setTermsError(undefined);
  }

  async function sendCode(name: string) {
    clearErrors();
    const parsed = parseSignIn(name, domain);
    if ('error' in parsed) {
      setFieldError(parsed.error);
      usernameRef.current?.focus();
      return;
    }
    if (!acceptedTerms) {
      setTermsError(AUTH_MESSAGES.termsRequired);
      termsRef.current?.focus();
      return;
    }
    setBusy(true);
    try {
      const res = await api<RequestOtpResponse>('/auth/request-otp', {
        method: 'POST',
        body: { email: `${parsed.username}@${parsed.domain}` },
      });
      if (challenge) toast.success(AUTH_MESSAGES.codeResent);
      setChallenge({ ...res, ...parsed, issuedAt: Date.now() });
      setOtp('');
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setRetryAt(Date.now() + AUTH_LIMITS.otpResendCooldownSeconds * 1000);
      }
      const usernameError = error instanceof ApiError ? (error.field('email') ?? error.field('username')) : undefined;
      const message = usernameError ?? errorMessage(error);
      // A resend from the code step keeps the user on that step, so it only gets the toast.
      if (!challenge) {
        if (usernameError) {
          setFieldError(usernameError);
          usernameRef.current?.focus();
        } else setFormError(message);
      }
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    clearErrors();
    const parsed = otpSchema(codeLength).safeParse(otp);
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      otpRef.current?.focus();
      return;
    }
    setBusy(true);
    try {
      const me = await api<MeResponse>('/auth/verify-otp', {
        method: 'POST',
        body: { challengeId: challenge.challengeId, otp: parsed.data },
      });
      setMe(me);
      toast.success(AUTH_MESSAGES.signedIn);
      void navigate(next, { replace: true });
    } catch (error) {
      const otpError = error instanceof ApiError ? error.field('otp') : undefined;
      if (otpError) {
        setFieldError(otpError);
        // "Incorrect code. N attempt(s) left." stays inline; locked/expired also gets a toast.
        if (otpError === AUTH_MESSAGES.otpLocked || otpError === AUTH_MESSAGES.otpExpired) {
          toast.error(otpError);
        }
      } else {
        const message = errorMessage(error);
        setFormError(message);
        toast.error(message);
      }
      setOtp('');
      otpRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  const errorId = fieldError ? `${fieldId}-error` : `${fieldId}-hint`;
  const typedFullEmail = username.includes('@');
  const fullEmail = challenge ? `${challenge.username}@${challenge.domain}` : '';

  return (
    <AuthLayout
      footer={
        <p className="text-center text-xs text-muted">
          Nobody from {BRAND.name} will ever ask you for your code.
        </p>
      }
    >
      <SignInCard>
        {!challenge ? (
          <>
            <h1 className="text-2xl font-bold tracking-tight">Sign in</h1>
            <p className="mt-1 text-sm text-muted">
              We’ll email you a one-time code to verify your address.
            </p>
            <form
              className="mt-5 flex flex-col gap-4"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void sendCode(username);
              }}
            >
              <FormError message={formError} />
              {!formError && endReason && endReason !== 'logout' && (
                <p
                  role="status"
                  className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm"
                >
                  {endReason === 'idle'
                    ? `You were signed out after ${Math.round(AUTH_LIMITS.sessionIdleSeconds / 60)} minutes without activity. Sign in again to continue.`
                    : 'Your session has ended. Sign in again to continue.'}
                </p>
              )}
              <div className="flex flex-col gap-2">
                <label htmlFor={fieldId} className="text-sm font-medium">
                  Email address
                </label>
                <div className={cn(inputBox, fieldError && 'border-danger')}>
                  <input
                    ref={usernameRef}
                    id={fieldId}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    autoFocus
                    placeholder="username or full email"
                    aria-invalid={fieldError ? true : undefined}
                    aria-describedby={errorId}
                    className="min-w-0 flex-1 bg-transparent px-3 text-sm placeholder:text-muted focus:outline-none"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (fieldError) setFieldError(undefined);
                    }}
                  />
                  {!typedFullEmail && (
                    <span aria-hidden className="flex items-center pr-2 text-sm text-muted">
                      @
                    </span>
                  )}
                  <Select
                    variant="inline"
                    hidden={typedFullEmail}
                    aria-label="Email domain"
                    className="w-auto shrink-0 border-l bg-surface-muted"
                    value={domain}
                    disabled={busy}
                    onChange={(e) => setDomain(toCompanyDomain(e.target.value))}
                  >
                    {COMPANY_EMAIL_DOMAINS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </Select>
                </div>
                <FieldMessage
                  id={fieldId}
                  error={fieldError}
                  hint="The part before the @, or your full address."
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="flex items-start gap-2 text-sm">
                  <input
                    ref={termsRef}
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 accent-primary"
                    checked={acceptedTerms}
                    aria-invalid={termsError ? true : undefined}
                    aria-describedby={termsError ? `${fieldId}-terms-error` : undefined}
                    onChange={(e) => {
                      setAcceptedTerms(e.target.checked);
                      if (e.target.checked) setTermsError(undefined);
                    }}
                  />
                  <span>
                    I accept the{' '}
                    <Link to="/terms" className="font-medium text-primary hover:underline">
                      Terms of Use
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy" className="font-medium text-primary hover:underline">
                      Privacy Policy
                    </Link>
                  </span>
                </label>
                {termsError && (
                  <p id={`${fieldId}-terms-error`} className="text-sm text-danger">
                    {termsError}
                  </p>
                )}
              </div>
              <Button
                type="submit"
                className="h-10 rounded-md text-sm font-semibold shadow-sm"
                disabled={busy || resendIn > 0}
              >
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {resendIn > 0 ? `Try again in ${mmss(resendIn)}` : 'Send code'}
              </Button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold tracking-tight">Enter verification code</h1>
            <p className="mt-1 text-sm text-muted">
              Code sent to <span className="text-foreground">{fullEmail}</span>
            </p>
            <form className="mt-5 flex flex-col gap-4" noValidate onSubmit={(e) => void verify(e)}>
              <p
                role="status"
                className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary"
              >
                {AUTH_MESSAGES.codeSent(
                  fullEmail,
                  Math.max(1, Math.round(challenge.expiresInSeconds / 60)),
                  codeLength,
                )}
              </p>
              <FormError message={formError} />
              <div className="flex flex-col gap-2">
                <label htmlFor={fieldId} className="text-sm font-medium">
                  {codeLength}-digit code
                </label>
                <div className={cn(inputBox, fieldError && 'border-danger')}>
                  <input
                    ref={otpRef}
                    id={fieldId}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={codeLength}
                    placeholder={'•'.repeat(codeLength)}
                    aria-invalid={fieldError ? true : undefined}
                    aria-describedby={errorId ?? `${fieldId}-hint`}
                    className="w-full bg-transparent text-center font-mono text-base tracking-[0.5em] placeholder:text-muted focus:outline-none"
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value.replace(/\D/g, ''));
                      if (fieldError) setFieldError(undefined);
                    }}
                  />
                </div>
                <FieldMessage
                  id={fieldId}
                  error={fieldError}
                  hint={expiresIn > 0 ? `Expires in ${mmss(expiresIn)}` : 'This code has expired.'}
                />
              </div>
              <Button
                type="submit"
                className="h-10 rounded-md text-sm font-semibold shadow-sm"
                disabled={busy || expiresIn === 0}
              >
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                Verify &amp; sign in
              </Button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 text-muted hover:text-foreground"
                  onClick={() => {
                    setChallenge(null);
                    clearErrors();
                  }}
                >
                  <ArrowLeft className="size-3.5" aria-hidden />
                  Change email
                </button>
                <button
                  type="button"
                  className="font-medium text-primary hover:underline disabled:font-normal disabled:text-muted disabled:no-underline"
                  disabled={busy || resendIn > 0}
                  onClick={() => void sendCode(challenge.username)}
                >
                  {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
                </button>
              </div>
            </form>
          </>
        )}
      </SignInCard>
    </AuthLayout>
  );
}
