import type { ChangeEvent, ComponentProps } from 'react';
import type { FieldRule } from '@/config/forms';
import { sanitizeInput } from '@/lib/sanitize';
import { cn } from '@/lib/utils';

/**
 * Form controls (shadcn-style): 40px (36px at the 90% root size), rounded, a soft focus ring, grey fill when disabled or
 * read-only, red border and ring when the field has an error.
 */
export const controlClass =
  'w-full rounded-lg border bg-surface px-3 text-sm text-foreground shadow-xs transition-[border-color,box-shadow] outline-none placeholder:text-muted/80 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted read-only:bg-surface-muted read-only:text-muted aria-invalid:border-danger aria-invalid:ring-danger/15';

export interface RuleProps {
  /** Length cap, live count (shown by `Field`) and sanitising; from `config/forms`. */
  rule?: FieldRule;
}

/** Wraps `onChange` so the value is sanitised before the form sees it. */
function sanitized<E extends HTMLInputElement | HTMLTextAreaElement>(
  rule: FieldRule | undefined,
  onChange: ((e: ChangeEvent<E>) => void) | undefined,
) {
  if (!rule) return onChange;
  return (e: ChangeEvent<E>) => {
    const el = e.target;
    const clean = sanitizeInput(el.value, rule.kind);
    if (clean !== el.value) {
      const caret = (el.selectionStart ?? clean.length) - (el.value.length - clean.length);
      el.value = clean;
      try {
        el.setSelectionRange(caret, caret);
      } catch {
        // email / number inputs have no selection API.
      }
    }
    onChange?.(e);
  };
}

export function Input({
  className,
  rule,
  onChange,
  maxLength,
  ...props
}: ComponentProps<'input'> & RuleProps) {
  return (
    <input
      className={cn(controlClass, 'h-10', className)}
      maxLength={maxLength ?? rule?.max}
      onChange={sanitized(rule, onChange)}
      {...props}
    />
  );
}

/** Searchable select (shadcn-style); see `select.tsx`. */
export { Select } from './select';

export function Textarea({
  className,
  rule,
  onChange,
  maxLength,
  ...props
}: ComponentProps<'textarea'> & RuleProps) {
  return (
    <textarea
      className={cn(controlClass, 'min-h-20 py-2 leading-relaxed', className)}
      maxLength={maxLength ?? rule?.max}
      onChange={sanitized(rule, onChange)}
      {...props}
    />
  );
}
