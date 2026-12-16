import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Bug, CheckCheck, Inbox, PhoneCall, RotateCcw, UserPlus, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Drawer } from '@/components/ui/drawer';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

interface Note {
  id: string;
  type: 'lead.new' | 'lead.assigned' | 'crash.new' | 'crash.regressed' | 'callback.new' | 'callback.assigned';
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

const LOOK: Record<Note['type'], { icon: LucideIcon; tone: string }> = {
  'lead.new': { icon: Inbox, tone: 'bg-primary/10 text-primary' },
  'lead.assigned': { icon: UserPlus, tone: 'bg-sky-500/10 text-sky-700 dark:text-sky-300' },
  'crash.new': { icon: Bug, tone: 'bg-danger/10 text-danger' },
  'crash.regressed': { icon: RotateCcw, tone: 'bg-danger/10 text-danger' },
  'callback.new': { icon: PhoneCall, tone: 'bg-danger/10 text-danger' },
  'callback.assigned': { icon: PhoneCall, tone: 'bg-sky-500/10 text-sky-700 dark:text-sky-300' },
};

function ago(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86_400)} d ago`;
}

const iconBtn =
  'relative grid size-9 shrink-0 place-items-center rounded-full border bg-surface text-muted transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary';

/**
 * Header bell: new leads, leads assigned to you and crashes, listed in a
 * right-side drawer (All / Unread). Polls the unread count every 30 s as a background request
 * (it does not keep an idle session alive).
 */
export function NotificationBell() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'all' | 'unread'>('all');

  const count = useQuery({
    queryKey: ['notifications', 'count'],
    queryFn: () => api<{ unread: number }>('/notifications/unread-count', { background: true }),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
  const list = useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: () => api<{ items: Note[]; unread: number }>('/notifications', { query: { limit: 30 }, background: true }),
    enabled: open,
  });
  const unread = list.data?.unread ?? count.data?.unread ?? 0;

  // A new notification arriving refreshes the open list.
  useEffect(() => {
    if (open) void qc.invalidateQueries({ queryKey: ['notifications', 'list'] });
  }, [count.data?.unread, open, qc]);

  const refresh = (d: { unread: number }) => {
    qc.setQueryData(['notifications', 'count'], d);
    void qc.invalidateQueries({ queryKey: ['notifications', 'list'] });
  };
  const readOne = useMutation({ mutationFn: (id: string) => api<{ unread: number }>(`/notifications/${id}/read`, { method: 'POST' }), onSuccess: refresh });
  const readAll = useMutation({ mutationFn: () => api<{ unread: number }>('/notifications/read-all', { method: 'POST' }), onSuccess: refresh });

  function openNote(n: Note) {
    if (!n.readAt) readOne.mutate(n.id);
    setOpen(false);
    if (n.link) void navigate(n.link);
  }

  const items = list.data?.items ?? [];
  const shown = tab === 'unread' ? items.filter((n) => !n.readAt) : items;
  const tabBtn = (key: 'all' | 'unread', label: string, n?: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      onClick={() => setTab(key)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
        tab === key ? 'border-primary bg-primary text-primary-foreground' : 'bg-surface text-muted hover:border-primary/40 hover:text-primary',
      )}
    >
      {label}
      {n !== undefined && <span className={cn('tabular-nums', tab === key ? 'opacity-90' : 'text-foreground')}>{n}</span>}
    </button>
  );

  return (
    <>
      <button
        type="button"
        className={iconBtn}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white dark:text-[#080909] tabular-nums">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        size="md"
        title="Notifications"
        description={unread ? `${unread} unread` : 'You are all caught up.'}
        footer={
          <>
            <span className="mr-auto text-xs text-muted">Latest 30 · read ones are cleared after 90 days</span>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-lg border bg-surface px-3 py-2 text-sm font-medium text-primary hover:bg-primary/10 disabled:text-muted disabled:hover:bg-surface"
              disabled={unread === 0 || readAll.isPending}
              onClick={() => readAll.mutate()}
            >
              <CheckCheck className="size-4" aria-hidden /> Mark all as read
            </button>
          </>
        }
      >
        <div role="tablist" aria-label="Show" className="mb-3 flex gap-2">
          {tabBtn('all', 'All', items.length)}
          {tabBtn('unread', 'Unread', unread)}
        </div>
        <ul className="-mx-5 divide-y border-y">
          {list.isPending ? (
            <li className="px-5 py-4 text-sm text-muted">Loading…</li>
          ) : list.isError ? (
            <li className="px-5 py-4 text-sm text-danger">Notifications could not be loaded. Close and try again.</li>
          ) : shown.length === 0 ? (
            <li className="px-5 py-10 text-center text-sm text-muted">{tab === 'unread' ? 'No unread notifications.' : 'You are all caught up.'}</li>
          ) : (
            shown.map((n) => {
              const look = LOOK[n.type] ?? LOOK['lead.new'];
              const Icon = look.icon;
              return (
                <li key={n.id}>
                  <button type="button" onClick={() => openNote(n)} className={cn('flex w-full gap-3 px-5 py-3 text-left hover:bg-surface-muted', !n.readAt && 'bg-primary/[0.04]')}>
                    <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', look.tone)}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-sm leading-snug', !n.readAt && 'font-semibold')}>{n.title}</span>
                      {n.body && <span className="mt-0.5 block text-xs text-muted">{n.body}</span>}
                      <span className="mt-0.5 block text-[11px] text-muted">{ago(n.createdAt)}</span>
                    </span>
                    {!n.readAt && <span aria-label="Unread" className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </Drawer>
    </>
  );
}
