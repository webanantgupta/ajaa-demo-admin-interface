import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type AnimationEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

interface Content {
  title: string;
  description: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}

/**
 * Right-side drawer (shadcn "Sheet") for create and edit forms: dimmed page behind, title bar,
 * scrolling body, and a footer that stays in view (Add / Cancel). Escape or the backdrop closes
 * it; focus moves into it on open and back to the trigger on close; the page doesn't scroll.
 * It slides in and back out: while closing it keeps showing the last content it had open, since
 * callers usually drop the form as soon as `open` turns false.
 */
export function Drawer({
  open,
  onClose,
  title,
  description,
  footer,
  size = 'lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  size?: 'md' | 'lg' | 'xl';
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // What is on screen: the live content while open, the last open content while sliding out.
  const [shown, setShown] = useState<Content | null>(null);
  if (
    open &&
    (shown?.title !== title ||
      shown.description !== description ||
      shown.footer !== footer ||
      shown.children !== children)
  ) {
    setShown({ title, description, footer, children });
  }
  const closing = !open && shown !== null;
  const onAnimationEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (closing && e.target === e.currentTarget) setShown(null);
  };

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // First field, else the panel itself.
    const first = panelRef.current?.querySelector<HTMLElement>(
      'input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
    );
    (first ?? panelRef.current)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
      // Keep Tab inside the drawer.
      if (e.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        const firstEl = focusable[0];
        const lastEl = focusable[focusable.length - 1];
        if (!firstEl || !lastEl) return;
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      trigger?.focus?.();
    };
  }, [open]);

  if (!shown) return null;
  return createPortal(
    <div className={cn('fixed inset-0 z-50 flex justify-end', closing && 'pointer-events-none')}>
      <div
        aria-hidden
        className={cn(
          'absolute inset-0 bg-black/40',
          closing
            ? 'animate-[fade-out_200ms_ease-in_forwards]'
            : 'animate-[fade-in_250ms_ease-out]',
        )}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onAnimationEnd={onAnimationEnd}
        className={cn(
          'relative flex h-full w-full flex-col bg-background shadow-2xl outline-none will-change-transform',
          closing
            ? 'animate-[slide-out-right_220ms_cubic-bezier(0.4,0,1,1)_forwards]'
            : 'animate-[slide-in-right_320ms_cubic-bezier(0.32,0.72,0,1)]',
          size === 'md' && 'sm:max-w-lg',
          size === 'lg' && 'sm:max-w-2xl',
          size === 'xl' && 'sm:max-w-4xl',
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b bg-surface px-5 py-3.5">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold text-primary">
              {shown.title}
            </h2>
            {shown.description && <p className="mt-0.5 text-sm text-muted">{shown.description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1.5 grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground"
          >
            <X className="size-5" aria-hidden />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 [-webkit-overflow-scrolling:touch]">
          {shown.children}
        </div>
        {shown.footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t bg-surface px-5 py-3">
            {shown.footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}
