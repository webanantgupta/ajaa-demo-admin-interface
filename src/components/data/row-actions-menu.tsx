import { MoreVertical, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { cn } from '@/lib/utils';

export interface RowAction {
  label: string;
  icon: LucideIcon;
  /** Either navigate somewhere… */
  to?: string;
  /** …or run something. */
  onSelect?: () => void;
  danger?: boolean;
  /** The action doesn't apply to this row. */
  hidden?: boolean;
  /** The action applies but can't run right now. */
  disabled?: boolean;
}

/**
 * The ⋮ menu at the end of a row. Positioned against the viewport, so a scrolling table never
 * clips it; danger actions go last.
 */
export function RowActionsMenu({ label, actions }: { label: string; actions: RowAction[] }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const menuId = useId();
  const visible = actions
    .filter((a) => !a.hidden)
    .sort((a, b) => Number(Boolean(a.danger)) - Number(Boolean(b.danger)));

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    const menuHeight = menuRef.current?.offsetHeight ?? 0;
    const below = r.bottom + 6;
    const top =
      below + menuHeight > window.innerHeight && r.top - 6 - menuHeight > 0
        ? r.top - 6 - menuHeight
        : below;
    setPos({ top, right: Math.max(8, window.innerWidth - r.right) });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !triggerRef.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    menuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  if (visible.length === 0) return null;
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Actions for ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'grid size-9 place-items-center rounded-lg border border-transparent text-muted transition-colors hover:border-border hover:bg-surface-muted hover:text-foreground',
          open && 'border-border bg-surface-muted text-foreground',
        )}
      >
        <MoreVertical className="size-4" aria-hidden />
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={`Actions for ${label}`}
          style={pos ? { top: pos.top, right: pos.right } : { visibility: 'hidden' }}
          className="fixed z-50 flex w-64 flex-col rounded-xl border bg-surface p-2 shadow-xl"
        >
          {visible.map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.label}
                type="button"
                role="menuitem"
                disabled={a.disabled}
                onClick={() => {
                  setOpen(false);
                  if (a.to) void navigate(a.to);
                  else a.onSelect?.();
                }}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-lg px-2 text-left text-sm hover:bg-surface-muted disabled:pointer-events-none disabled:opacity-50',
                  a.danger ? 'text-danger' : 'text-foreground',
                )}
              >
                <span
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-lg',
                    a.danger ? 'bg-danger/10 text-danger' : 'bg-primary/10 text-primary',
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </span>
                {a.label}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
