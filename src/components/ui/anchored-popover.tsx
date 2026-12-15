import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

const GAP = 6;
const MARGIN = 8;

/**
 * A floating panel (select list, calendar) rendered into `document.body` and pinned to its
 * trigger with fixed positioning, so a scrolling drawer or card never clips it. It opens below
 * the trigger, flips above when there is more room there, follows the trigger while anything
 * scrolls, and closes on a click outside either of them. Positioning writes styles directly to
 * the element, so scrolling never re-renders React.
 */
export function AnchoredPopover({
  anchorRef,
  open,
  onClose,
  matchWidth = false,
  minWidth,
  maxHeight = 320,
  className,
  children,
  ...rest
}: {
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  /** Same width as the trigger (select lists); otherwise the content decides. */
  matchWidth?: boolean;
  minWidth?: number;
  maxHeight?: number;
  className?: string;
  children: ReactNode;
  id?: string;
  role?: string;
  'aria-label'?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const anchor = anchorRef.current;
      const panel = panelRef.current;
      if (!anchor || !panel) return;
      const r = anchor.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const width = matchWidth ? Math.max(r.width, minWidth ?? 0) : undefined;
      if (width !== undefined) panel.style.width = `${width}px`;
      else if (minWidth) panel.style.minWidth = `${minWidth}px`;

      const below = vh - r.bottom - GAP - MARGIN;
      const above = r.top - GAP - MARGIN;
      const natural = Math.min(panel.scrollHeight, maxHeight);
      const flip = below < natural && above > below;
      const room = Math.max(120, Math.min(maxHeight, flip ? above : below));
      panel.style.maxHeight = `${room}px`;

      const w = panel.offsetWidth;
      const left = Math.min(Math.max(MARGIN, r.left), Math.max(MARGIN, vw - w - MARGIN));
      panel.style.left = `${left}px`;
      if (flip) {
        panel.style.top = '';
        panel.style.bottom = `${vh - r.top + GAP}px`;
      } else {
        panel.style.bottom = '';
        panel.style.top = `${r.bottom + GAP}px`;
      }
      panel.dataset['side'] = flip ? 'top' : 'bottom';
    };
    place();
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !anchorRef.current?.contains(t)) onCloseRef.current();
    };
    // Capture: also follows scrolling inside drawers and cards, not just the page.
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    document.addEventListener('pointerdown', onPointer);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    if (panelRef.current) observer?.observe(panelRef.current);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      document.removeEventListener('pointerdown', onPointer);
      observer?.disconnect();
    };
  }, [open, anchorRef, matchWidth, minWidth, maxHeight]);

  if (!open) return null;
  return createPortal(
    <div
      ref={panelRef}
      {...rest}
      style={{ position: 'fixed', top: -9999, left: -9999 }}
      className={cn(
        'z-[60] flex animate-[pop-in_120ms_ease-out] flex-col overflow-hidden rounded-lg border bg-surface text-foreground shadow-xl',
        className,
      )}
    >
      {children}
    </div>,
    document.body,
  );
}
