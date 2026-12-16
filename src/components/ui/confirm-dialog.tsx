import { AlertTriangle, Loader2 } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './button';

/**
 * A centred "Are you sure?" dialog (replaces `window.confirm` for important actions). Focus
 * starts on Cancel, Tab stays inside, Escape or the backdrop cancels; the page behind cannot be
 * used while it is open.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  pending = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for destructive actions. */
  danger?: boolean;
  /** Shows a spinner and blocks both buttons while the action runs. */
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const bodyId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancelRef.current();
      }
      if (e.key === 'Tab' && panelRef.current) {
        const buttons = panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled])');
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      trigger?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center p-4">
      <div
        aria-hidden
        className="absolute inset-0 animate-[fade-in_150ms_ease-out] bg-black/50"
        onClick={() => !pending && onCancel()}
      />
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={children ? bodyId : undefined}
        className="relative w-full max-w-sm animate-[pop-in_150ms_ease-out] rounded-xl border bg-surface p-5 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <span
            className={
              danger
                ? 'grid size-10 shrink-0 place-items-center rounded-full bg-danger/10 text-danger'
                : 'grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary'
            }
          >
            <AlertTriangle className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-bold text-primary">
              {title}
            </h2>
            {children && (
              <div id={bodyId} className="mt-1.5 text-sm text-muted">
                {children}
              </div>
            )}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button ref={cancelRef} variant="outline" disabled={pending} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            disabled={pending}
            onClick={onConfirm}
            className={danger ? 'bg-danger text-white dark:text-[#080909] hover:bg-danger/90' : undefined}
          >
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
