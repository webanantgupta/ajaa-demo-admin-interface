import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * Screen title + one-line description, actions on the right (wrapping under on phones). Detail
 * screens pass `onBack` for the outlined back button.
 */
export function PageHeader({
  title,
  description,
  actions,
  onBack,
  backLabel = 'Back',
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={backLabel}
            title={backLabel}
            className="grid size-10 shrink-0 place-items-center rounded-lg border bg-surface text-muted hover:bg-surface-muted hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-bold tracking-tight text-primary">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
