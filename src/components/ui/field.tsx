import { CircleAlert, Info } from 'lucide-react';
import { cloneElement, useId, type ReactElement, type ReactNode } from 'react';
import type { FieldRule } from '@/config/forms';
import { wordCount } from '@/lib/sanitize';
import { cn } from '@/lib/utils';

interface FieldProps {
  label: string;
  /** Shows a red asterisk and marks the control `aria-required`. */
  required?: boolean;
  /** Error from the server or client validation; links to the control via aria-describedby. */
  error?: string | undefined;
  hint?: string;
  /** Short explanation behind an ⓘ next to the label. */
  info?: string;
  /** Fixed text joined to the right of the control, e.g. an email domain. */
  suffix?: ReactNode;
  /** Something beside the control: a button ("Send OTP") or a status icon (verified ✓). */
  addon?: ReactNode;
  /** Right-aligned action on the label row ("Add new group"). */
  labelAction?: ReactNode;
  className?: string;
  children: ReactElement<Record<string, unknown>>;
}

/** Label, control, hint and error wired together accessibly. */
export function Field({
  label,
  required,
  error,
  hint,
  info,
  suffix,
  addon,
  labelAction,
  className,
  children,
}: FieldProps) {
  const id = useId();
  // The ⓘ text describes the control rather than naming it, so the field's accessible name
  // stays its label ("Applies to"), and screen readers read the hint after it.
  const describedBy = [info && `${id}-info`, hint && `${id}-hint`, error && `${id}-error`]
    .filter(Boolean)
    .join(' ');
  const control = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-required': required || undefined,
    'aria-describedby': describedBy || undefined,
  };
  const counter = liveCount(
    children.props['rule'] as FieldRule | undefined,
    children.props['value'],
  );
  const input = suffix ? (
    <div className="flex min-w-0 flex-1 items-stretch">
      {cloneElement(children, {
        ...control,
        className: cn(children.props['className'] as string | undefined, 'rounded-r-none'),
      })}
      <span className="flex items-center rounded-r-lg border border-l-0 bg-surface-muted px-3 text-sm text-muted select-none">
        {suffix}
      </span>
    </div>
  ) : (
    cloneElement(children, control)
  );
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="flex items-center gap-1.5 text-sm font-medium text-foreground"
        >
          <span>
            {label}
            {required && (
              <span aria-hidden className="ml-0.5 text-danger">
                *
              </span>
            )}
          </span>
        </label>
        {info && (
          <span title={info} className="-ml-1 mr-auto text-primary">
            <Info className="size-3.5" aria-hidden />
            <span id={`${id}-info`} className="sr-only">
              {info}
            </span>
          </span>
        )}
        {labelAction}
      </div>
      {addon ? (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">{input}</div>
          {addon}
        </div>
      ) : (
        input
      )}
      {(hint || error || counter) && (
        <div className="flex items-start justify-between gap-3">
          {error ? (
            <p
              id={`${id}-error`}
              className="flex items-center gap-1 text-xs font-medium text-danger"
            >
              <CircleAlert className="size-3.5 shrink-0" aria-hidden />
              {error}
            </p>
          ) : hint ? (
            <p id={`${id}-hint`} className="text-xs text-muted">
              {hint}
            </p>
          ) : (
            <span />
          )}
          {counter}
        </div>
      )}
    </div>
  );
}

/** "12/200" (and "· 3 words" for long text) under a field that has a rule. */
function liveCount(rule: FieldRule | undefined, value: unknown) {
  if (!rule || typeof value !== 'string') return null;
  const used = value.length;
  if (used < rule.max * (rule.countFrom ?? 0)) return null;
  const full = used >= rule.max;
  return (
    <span
      className={cn(
        'shrink-0 text-xs tabular-nums',
        full ? 'font-semibold text-danger' : used >= rule.max * 0.9 ? 'text-warning' : 'text-muted',
      )}
      title={full ? 'Character limit reached' : undefined}
    >
      {rule.words && used > 0 && `${wordCount(value)} words · `}
      {used}/{rule.max}
    </span>
  );
}

export function FormError({ message }: { message?: string | undefined }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger sm:col-span-full"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}
