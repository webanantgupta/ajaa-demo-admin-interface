import { AUTH_LIMITS } from '@/lib/auth-limits';
import { Clock, LogOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { api, msSinceServerContact } from '@/lib/api';
import { cn } from '@/lib/utils';

const IDLE_MS = AUTH_LIMITS.sessionIdleSeconds * 1000;
const WARN_MS = AUTH_LIMITS.sessionWarningSeconds * 1000;
/** While someone is active, the server session is extended at most this often. */
const HEARTBEAT_MS = 60_000;
/** Activity is shared between tabs, so working in one keeps the others signed in too. */
const ACTIVITY_KEY = 'ul-last-activity';
const ENDED_KEY = 'ul-session-ended';
/** Real actions only: merely moving the mouse over the page does not keep a session open. */
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

function readShared(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}
function writeShared(key: string, value: number) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Private windows: this tab still counts on its own.
  }
}

function mmss(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Inactivity timer in the header: counts down 30 minutes from the last click, key press, scroll
 * or touch (in any tab), asks "stay signed in or sign out?" for the last minute, then signs out.
 * While the person is active it keeps the server session alive with a light `/me` call at most
 * once a minute; during the final-minute prompt only the buttons count, so a stray mouse move
 * cannot keep an unattended screen open.
 */
export function SessionTimer({
  onTimeout,
  onSignOut,
  onEndedElsewhere,
}: {
  /** Countdown reached zero: sign out as idle. */
  onTimeout: () => void;
  /** "Sign out" in the prompt. */
  onSignOut: () => void;
  /** Another tab timed out the shared session. */
  onEndedElsewhere: () => void;
}) {
  // A reload continues the countdown from the last real activity (shared between tabs) instead
  // of starting a fresh hour; only when there is none yet does it start now.
  const [lastActivity, setLastActivity] = useState(() => {
    const shared = readShared(ACTIVITY_KEY);
    const now = Date.now();
    return shared > 0 && shared <= now && now - shared < IDLE_MS ? shared : now;
  });
  const [now, setNow] = useState(() => Date.now());
  const activityRef = useRef(lastActivity);
  const pingRef = useRef(lastActivity);
  const warningRef = useRef(false);
  const doneRef = useRef(false);
  const stayRef = useRef<HTMLButtonElement>(null);
  const callbacks = useRef({ onTimeout, onEndedElsewhere });
  useEffect(() => {
    callbacks.current = { onTimeout, onEndedElsewhere };
  }, [onTimeout, onEndedElsewhere]);

  const remaining = lastActivity + IDLE_MS - now;
  const warning = remaining <= WARN_MS;
  useEffect(() => {
    warningRef.current = warning;
    if (warning) stayRef.current?.focus();
  }, [warning]);

  useEffect(() => {
    const record = (at: number, share: boolean) => {
      if (at - activityRef.current < 1000) return;
      activityRef.current = at;
      setLastActivity(at);
      if (share) writeShared(ACTIVITY_KEY, at);
    };
    const onActivity = (e: Event) => {
      // Reload shortcuts are not activity: they would reset the countdown on the way out.
      if (e instanceof KeyboardEvent) {
        const k = e.key.toLowerCase();
        if (k === 'f5' || ((e.ctrlKey || e.metaKey) && k === 'r')) return;
      }
      if (!warningRef.current) record(Date.now(), true);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === ACTIVITY_KEY) record(readShared(ACTIVITY_KEY), false);
      if (e.key === ENDED_KEY && !doneRef.current) {
        doneRef.current = true;
        callbacks.current.onEndedElsewhere();
      }
    };
    const tick = () => {
      const t = Date.now();
      setNow(t);
      const left = activityRef.current + IDLE_MS - t;
      if (left <= 0 && !doneRef.current) {
        doneRef.current = true;
        writeShared(ENDED_KEY, t);
        callbacks.current.onTimeout();
        return;
      }
      // Keep the server session in step with real activity (any API call already counts).
      if (
        activityRef.current > pingRef.current &&
        t - pingRef.current >= HEARTBEAT_MS &&
        msSinceServerContact() >= HEARTBEAT_MS
      ) {
        pingRef.current = t;
        void api('/me').catch(() => undefined);
      }
    };
    const shared = readShared(ACTIVITY_KEY);
    if (shared > activityRef.current && Date.now() - shared < IDLE_MS) record(shared, false);
    for (const e of ACTIVITY_EVENTS) window.addEventListener(e, onActivity, { passive: true });
    window.addEventListener('storage', onStorage);
    const timer = setInterval(tick, 1000);
    return () => {
      for (const e of ACTIVITY_EVENTS) window.removeEventListener(e, onActivity);
      window.removeEventListener('storage', onStorage);
      clearInterval(timer);
    };
  }, []);

  function stay() {
    const t = Date.now();
    activityRef.current = t;
    pingRef.current = t;
    warningRef.current = false;
    setLastActivity(t);
    setNow(t);
    writeShared(ACTIVITY_KEY, t);
    void api('/me').catch(() => undefined);
  }

  const low = remaining <= 5 * 60_000;
  return (
    <>
      <span
        className={cn(
          'hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums sm:inline-flex',
          low ? 'border-warning/40 bg-warning/10 text-warning' : 'text-muted',
        )}
        title={`You are signed out after ${Math.round(IDLE_MS / 60000)} minutes without activity`}
        aria-label={`Session time left: ${mmss(remaining)}`}
      >
        <Clock className="size-3.5" aria-hidden />
        {mmss(remaining)}
      </span>

      {warning &&
        createPortal(
          <div className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4">
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="session-warning-title"
              aria-describedby="session-warning-text"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  stay();
                }
              }}
              className="w-full max-w-sm animate-[pop-in_150ms_ease-out] rounded-xl border bg-surface p-5 shadow-2xl"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-warning/15 text-warning">
                  <Clock className="size-5" aria-hidden />
                </span>
                <h2 id="session-warning-title" className="text-base font-bold text-primary">
                  Are you still there?
                </h2>
              </div>
              <p id="session-warning-text" className="mt-3 text-sm text-muted">
                There has been no activity for a while. For your security you will be signed out in{' '}
                <strong className="text-foreground tabular-nums" aria-live="polite">
                  {mmss(remaining)}
                </strong>
                .
              </p>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={onSignOut}>
                  <LogOut className="size-4" aria-hidden />
                  Sign out
                </Button>
                <Button ref={stayRef} onClick={stay}>
                  Stay signed in
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
