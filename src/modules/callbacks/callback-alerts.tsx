import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PhoneCall, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { io } from 'socket.io-client';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { CallbackItem, MeResponse } from '@/lib/types';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';
import { AssignList } from './assign-list';

const MUTE_KEY = 'ul-callback-muted';

/** The menu badge (waiting requests, or my open ones). Polls; socket events refresh it at once. */
export function useCallbackCount(me: MeResponse | null): number {
  const count = useQuery({
    queryKey: ['callbacks', 'count'],
    queryFn: () => api<{ count: number }>('/callbacks/count', { background: true }),
    enabled: hasPermission(me, 'callbacks.read'),
    refetchInterval: 30_000,
  });
  return count.data?.count ?? 0;
}

function beep() {
  try {
    const audio = new AudioContext();
    const gain = audio.createGain();
    gain.gain.value = 0.08;
    gain.connect(audio.destination);
    [880, 660].forEach((hz, i) => {
      const tone = audio.createOscillator();
      tone.frequency.value = hz;
      tone.connect(gain);
      tone.start(audio.currentTime + i * 0.25);
      tone.stop(audio.currentTime + i * 0.25 + 0.2);
    });
    setTimeout(() => void audio.close(), 800);
  } catch {
    // Sound is a bonus: browsers may block it before the first click.
  }
}

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Live call-back alerts. Managers get a popup for every waiting request (including ones raised
 * while they were away); representatives are told when one is assigned to them. If the socket
 * cannot connect, the waiting list is polled instead.
 */
export function CallbackAlerts() {
  const me = useSessionStore((s) => s.me);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const isManager = hasPermission(me, 'leads.assign');
  const listens = isManager || hasPermission(me, 'callbacks.read');
  const [live, setLive] = useState(false);
  const [muted, setMuted] = useState(readMuted);
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  /** The request whose assign list is open. */
  const [assigning, setAssigning] = useState<string | null>(null);

  const pending = useQuery({
    queryKey: ['callbacks', 'pending'],
    queryFn: () => api<{ items: CallbackItem[] }>('/callbacks/pending', { background: true }),
    enabled: isManager,
    refetchInterval: live ? 60_000 : 10_000,
  });

  useEffect(() => {
    if (!listens) return;
    const socket = io('/admin', { transports: ['websocket'], autoConnect: false });
    const refresh = () => {
      void qc.invalidateQueries({ queryKey: ['callbacks'] });
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    };
    // After (re)connecting, reload: events sent while offline are not replayed.
    socket.on('connect', () => {
      setLive(true);
      refresh();
    });
    socket.on('disconnect', () => setLive(false));
    socket.on('callback:created', (c: CallbackItem) => {
      // A reminder brings back a popup that was closed.
      setDismissed((d) => new Set([...d].filter((id) => id !== c.id)));
      refresh();
    });
    socket.on('callback:assigned', refresh);
    socket.on('callback:updated', refresh);
    socket.on('callback:assigned-to-you', (c: CallbackItem) => {
      toast.info(`A call back is assigned to you: ${c.lead.name ?? c.lead.phone ?? c.lead.displayNumber}`);
      refresh();
    });
    // Connect on the next tick: React's development double mount would otherwise drop a half-open
    // socket, which the dev proxy reports as an error.
    const start = setTimeout(() => socket.connect(), 0);
    return () => {
      clearTimeout(start);
      socket.close();
    };
  }, [listens, qc]);

  const waiting = (pending.data?.items ?? []).filter((c) => !dismissed.has(c.id));
  const current = waiting[0];

  // One sound per newly shown request.
  const heard = useRef(new Set<string>());
  useEffect(() => {
    if (!current || heard.current.has(current.id)) return;
    heard.current.add(current.id);
    if (!muted) beep();
  }, [current, muted]);

  if (!isManager || !current) return null;

  const dismiss = () => setDismissed((d) => new Set(d).add(current.id));
  const toggleMute = () => {
    try {
      localStorage.setItem(MUTE_KEY, muted ? '0' : '1');
    } catch {
      // Not remembered in private windows.
    }
    setMuted(!muted);
  };
  const rows: [string, string | null][] = [
    ['Name', current.lead.name],
    ['Phone', current.lead.phone],
    ['Email', current.lead.email],
    ['Location', current.lead.location],
    ['Budget', current.lead.budgets.join(', ')],
    ['Requested', formatDateTime(current.requestedAt)],
    ['Page', current.pageUrl],
  ];

  return (
    <section
      role="alertdialog"
      aria-labelledby="callback-alert-title"
      className="fixed right-4 bottom-4 z-40 flex max-h-[calc(100dvh-6rem)] w-96 max-w-[calc(100vw-2rem)] flex-col gap-3 overflow-y-auto rounded-xl border-2 border-primary bg-surface p-4 shadow-2xl"
    >
      <header className="flex items-start gap-2">
        <PhoneCall className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <h2 id="callback-alert-title" className="flex-1 font-bold text-primary">
          A customer requested a call back
          {waiting.length > 1 && <span className="block text-xs font-normal text-muted">{waiting.length - 1} more waiting</span>}
        </h2>
        <button type="button" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'Unmute alert sound' : 'Mute alert sound'} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-muted">
          {muted ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
        </button>
        <button type="button" onClick={dismiss} aria-label="Close (the request stays in the queue)" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-muted">
          <X className="size-4" aria-hidden />
        </button>
      </header>
      <dl className="text-sm">
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="grid grid-cols-[6rem_1fr] gap-2 py-0.5">
              <dt className="text-muted">{k}</dt>
              <dd className="min-w-0 break-words">{v}</dd>
            </div>
          ))}
      </dl>
      {assigning === current.id && <AssignList request={current} onDone={() => setAssigning(null)} />}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => {
            dismiss();
            void navigate(`/leads/${current.lead.id}`);
          }}
        >
          View lead
        </Button>
        <Button onClick={() => setAssigning(assigning === current.id ? null : current.id)} aria-expanded={assigning === current.id}>
          Assign
        </Button>
      </div>
    </section>
  );
}
