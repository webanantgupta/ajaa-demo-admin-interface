import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToastStore, type ToastTone } from '@/stores/toast-store';

const TONE: Record<ToastTone, { icon: typeof Info; className: string }> = {
  success: { icon: CircleCheck, className: 'border-success/40 text-success' },
  error: { icon: CircleAlert, className: 'border-danger/40 text-danger' },
  info: { icon: Info, className: 'border-primary/40 text-primary' },
};

/** Renders toasts pushed through `toast.*` in the top-right corner. Mount once. */
export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col items-end gap-2 sm:left-auto sm:w-96"
    >
      {toasts.map((t) => {
        const { icon: Icon, className } = TONE[t.tone];
        return (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex w-full items-start gap-3 rounded-lg border border-l-4 bg-surface px-4 py-3 shadow-lg',
              className,
            )}
          >
            <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
            <p className="flex-1 text-sm text-foreground">{t.message}</p>
            <button
              type="button"
              aria-label="Dismiss notification"
              className="-m-1 rounded p-1 text-muted hover:text-foreground"
              onClick={() => dismiss(t.id)}
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}
