import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * A numbered form section: tinted header band with an icon and "1. Title", a one-line
 * description, then the fields in two columns (one on phones). Fields that need the full width
 * take `className="sm:col-span-2"`.
 */
export function FormSection({
  step,
  title,
  description,
  icon: Icon,
  children,
  className,
}: {
  step?: number;
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('overflow-hidden rounded-xl border bg-surface shadow-xs', className)}>
      <header className="flex items-center gap-3 border-b bg-surface-muted/70 px-4 py-2.5">
        {Icon && <Icon className="size-4.5 shrink-0 text-primary" aria-hidden />}
        <h2 className="text-base font-bold text-primary">
          {step !== undefined && `${step}. `}
          {title}
        </h2>
      </header>
      <div className="flex flex-col gap-4 p-4">
        {description && <p className="text-sm text-muted">{description}</p>}
        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">{children}</div>
      </div>
    </section>
  );
}
