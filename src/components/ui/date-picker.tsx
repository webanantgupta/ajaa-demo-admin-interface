import { CalendarDays, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Matcher } from 'react-day-picker';
import { cn } from '@/lib/utils';
import { AnchoredPopover } from './anchored-popover';
import { Calendar } from './calendar';
import { controlClass } from './input';

/** `YYYY-MM-DD` for a local date. */
export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function parse(value: string | undefined): Date | undefined {
  const m = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
}
/** dd-mm-yyyy, the format lists use. */
function display(value: string): string {
  const [y, m, d] = value.split('-');
  return y && m && d ? `${d}-${m}-${y}` : '';
}

/**
 * Date field: the shadcn date-picker pattern — a button showing the date that opens the shadcn
 * <Calendar> (react-day-picker). The value is `YYYY-MM-DD` or '', the same as a native date input,
 * so forms and validation are unchanged. The calendar floats above the page (a drawer's scrolling
 * body never cuts it off); month and year dropdowns reach far-away dates.
 */
export function DatePicker({
  value,
  onChange,
  placeholder = 'Select date',
  min,
  max,
  disabled,
  className,
  ...aria
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
  'aria-describedby'?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const selected = parse(value);
  const minDate = parse(min);
  const maxDate = parse(max);
  const [month, setMonth] = useState<Date>(() => selected ?? new Date());
  const now = new Date();

  const off: Matcher[] = [];
  if (minDate) off.push({ before: minDate });
  if (maxDate) off.push({ after: maxDate });
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayAllowed = (!minDate || today >= minDate) && (!maxDate || today <= maxDate);

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div className={cn('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setMonth(selected ?? minDate ?? new Date());
          setOpen((o) => !o);
        }}
        // A <button> matches :read-only; keep it looking editable.
        className={cn(
          controlClass,
          'flex h-10 items-center justify-between pr-3 text-left read-only:bg-surface read-only:text-foreground disabled:bg-surface-muted disabled:text-muted',
        )}
        {...aria}
      >
        <span className={cn(!value && 'text-muted/80')}>{value ? display(value) : placeholder}</span>
        <CalendarDays className="size-4 text-muted" aria-hidden />
      </button>
      {value && !disabled && (
        <button
          type="button"
          aria-label="Clear date"
          onClick={() => onChange('')}
          className="absolute top-1/2 right-9 grid size-6 -translate-y-1/2 place-items-center rounded text-muted hover:bg-surface-muted hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
      <AnchoredPopover
        anchorRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        maxHeight={440}
        role="dialog"
        aria-label="Choose date"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            // Escape must not also close the drawer the field sits in.
            e.preventDefault();
            e.stopPropagation();
            close();
          }
        }}
        className="overflow-y-auto rounded-xl p-0"
      >
        <Calendar
          mode="single"
          autoFocus
          captionLayout="dropdown"
          startMonth={minDate ?? new Date(now.getFullYear() - 20, 0)}
          endMonth={maxDate ?? new Date(now.getFullYear() + 10, 11)}
          month={month}
          onMonthChange={setMonth}
          selected={selected}
          disabled={off}
          onSelect={(d) => {
            if (!d) return;
            onChange(toIsoDate(d));
            close();
          }}
        />
        <div className="flex justify-between border-t px-3 py-2">
          <button
            type="button"
            disabled={!todayAllowed}
            className="rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-primary/10 disabled:opacity-40"
            onClick={() => {
              onChange(toIsoDate(today));
              close();
            }}
          >
            Today
          </button>
          <button
            type="button"
            className="rounded-md px-2 py-1 text-sm text-muted hover:bg-surface-muted"
            onClick={() => {
              onChange('');
              close();
            }}
          >
            Clear
          </button>
        </div>
      </AnchoredPopover>
    </div>
  );
}
