import { Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { AnchoredPopover } from './anchored-popover';
import { DatePicker } from './date-picker';
import { controlClass } from './input';

const pad = (n: number) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, h) => pad(h));

/**
 * Time field (shadcn-style, same look as DatePicker): a button showing HH:mm that opens an hour
 * column and a minute column. The value is `HH:mm` (24-hour) or ''.
 */
export function TimePicker({
  value,
  onChange,
  minuteStep = 5,
  placeholder = 'Time',
  disabled,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  minuteStep?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [h = '', m = ''] = value ? value.split(':') : [];
  const minutes = Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => pad(i * minuteStep));
  // A value off the step (e.g. 10:07 from a saved schedule) still shows as selected.
  if (m && !minutes.includes(m)) {
    minutes.push(m);
    minutes.sort();
  }

  // Bring the selected hour and minute into view when the panel opens.
  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() =>
      panelRef.current?.querySelectorAll<HTMLElement>('[aria-selected="true"]').forEach((el) => el.scrollIntoView({ block: 'center' })),
    );
  }, [open]);

  function set(nh: string, nm: string) {
    onChange(`${nh}:${nm}`);
  }

  const cell = (selected: boolean) =>
    cn(
      'h-8 w-full shrink-0 rounded-md text-sm tabular-nums transition-colors',
      selected ? 'bg-primary font-semibold text-primary-foreground' : 'hover:bg-surface-muted',
    );

  return (
    <div className={cn('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          controlClass,
          'flex h-10 items-center justify-between pr-3 text-left read-only:bg-surface read-only:text-foreground disabled:bg-surface-muted disabled:text-muted',
        )}
      >
        <span className={cn('tabular-nums', !value && 'text-muted/80')}>{value || placeholder}</span>
        <Clock className="size-4 text-muted" aria-hidden />
      </button>
      <AnchoredPopover
        anchorRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        maxHeight={300}
        role="dialog"
        aria-label="Choose time"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
            triggerRef.current?.focus();
          }
        }}
        className="w-44 rounded-xl p-2"
      >
        <div ref={panelRef} className="flex min-h-0 flex-1 flex-col">
          <div className="grid grid-cols-2 gap-1 pb-1 text-center text-xs font-medium text-muted" aria-hidden>
            <span>Hour</span>
            <span>Min</span>
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-1">
            <div role="listbox" aria-label="Hour" className="flex max-h-56 flex-col gap-0.5 overflow-y-auto pr-0.5">
              {HOURS.map((x) => (
                <button key={x} type="button" role="option" aria-selected={x === h} className={cell(x === h)} onClick={() => set(x, m || '00')}>
                  {x}
                </button>
              ))}
            </div>
            <div role="listbox" aria-label="Minute" className="flex max-h-56 flex-col gap-0.5 overflow-y-auto pr-0.5">
              {minutes.map((x) => (
                <button
                  key={x}
                  type="button"
                  role="option"
                  aria-selected={x === m}
                  className={cell(x === m)}
                  onClick={() => {
                    set(h || '09', x);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
        </div>
      </AnchoredPopover>
    </div>
  );
}

/**
 * Date and time field: DatePicker + TimePicker side by side. The value is `YYYY-MM-DDTHH:mm`
 * (local time) or '' — the same as a native datetime-local input. Picking a date without a time
 * defaults the time to 09:00; clearing the date clears the whole value.
 */
export function DateTimePicker({
  value,
  onChange,
  min,
  max,
  minuteStep,
  disabled,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  /** `YYYY-MM-DD` bounds for the date part. */
  min?: string;
  max?: string;
  minuteStep?: number;
  disabled?: boolean;
  className?: string;
}) {
  const [date = '', time = ''] = value ? value.split('T') : [];
  // Remember a time chosen before the date, so the order of picking does not matter.
  const [pendingTime, setPendingTime] = useState('');
  const shownTime = time.slice(0, 5) || pendingTime;

  return (
    <div className={cn('grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2', className)}>
      <DatePicker
        value={date}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(d) => onChange(d ? `${d}T${shownTime || '09:00'}` : '')}
      />
      <TimePicker
        value={shownTime}
        minuteStep={minuteStep}
        disabled={disabled}
        onChange={(t) => {
          setPendingTime(t);
          if (date) onChange(`${date}T${t}`);
        }}
      />
    </div>
  );
}
