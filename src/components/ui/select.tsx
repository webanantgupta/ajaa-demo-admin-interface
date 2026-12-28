import { Check, ChevronDown, ChevronRight, Search } from 'lucide-react';
import {
  Children,
  Fragment,
  isValidElement,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/utils';
import { AnchoredPopover } from './anchored-popover';
import { controlClass } from './input';

interface Option {
  value: string;
  label: string;
  disabled: boolean;
  group?: string;
  /** `data-parent` on the option: the value of the option it is listed under. */
  parent?: string;
}

/** Lists with more options than this get a search box. */
const SEARCH_FROM = 7;

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** Reads `<option>` / `<optgroup>` children, so callers keep writing them as for a native select. */
function collect(children: ReactNode, group?: string): Option[] {
  const out: Option[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<Record<string, unknown>>(child)) return;
    const props = child.props;
    if (child.type === 'option') {
      const label = textOf(props['children'] as ReactNode);
      out.push({
        value: props['value'] === undefined ? label : String(props['value']),
        label,
        disabled: Boolean(props['disabled']),
        ...(group ? { group } : {}),
        ...(props['data-parent'] ? { parent: String(props['data-parent']) } : {}),
      });
    } else if (child.type === 'optgroup') {
      out.push(...collect(props['children'] as ReactNode, String(props['label'] ?? '')));
    } else if (child.type === Fragment) {
      out.push(...collect(props['children'] as ReactNode, group));
    }
  });
  return out;
}

export interface SelectProps {
  value?: string | number | readonly string[];
  onChange?: (e: ChangeEvent<HTMLSelectElement>) => void;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
  /** Shown when the value matches no option. */
  placeholder?: string;
  /** Force the search box on or off (default: on for long lists). */
  searchable?: boolean;
  /** `inline` drops the border, for a select joined to another control. */
  variant?: 'default' | 'inline';
  /** `sm` (36px) for toolbars. */
  size?: 'sm' | 'md';
  id?: string;
  name?: string;
  hidden?: boolean;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
  'aria-describedby'?: string;
}

/**
 * Select (shadcn-style combobox): a trigger like the other inputs and a floating list with a
 * search box, check mark on the chosen option and full keyboard use (arrows, Home/End, Enter,
 * Escape, typing to search). Takes the same `<option>` children and `onChange(e)` as a native
 * `<select>`, so forms read `e.target.value` exactly as before.
 */
export function Select({
  value,
  onChange,
  children,
  disabled,
  className,
  placeholder = 'Select',
  searchable,
  variant = 'default',
  size = 'md',
  hidden,
  name,
  ...aria
}: SelectProps) {
  // Options with a parent follow it, and stay folded away until the parent is opened.
  const options = useMemo(() => {
    const all = collect(children);
    return all.filter((o) => !o.parent).flatMap((o) => [o, ...all.filter((c) => c.parent === o.value)]);
  }, [children]);
  const [expanded, setExpanded] = useState<string>();
  const current = String(value ?? '');
  const selected = options.find((o) => o.value === current);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const withSearch = searchable ?? options.length > SEARCH_FROM;

  const q = query.trim().toLowerCase();
  const shown = q
    ? options.filter((o) => o.label.toLowerCase().includes(q))
    : options.filter((o) => !o.parent || o.parent === expanded);
  const hasChildren = (value: string) => options.some((o) => o.parent === value);

  function show(initialQuery = '') {
    if (disabled) return;
    const open = selected?.parent;
    setExpanded(open);
    const idx = options.filter((o) => !o.parent || o.parent === open).findIndex((o) => o.value === current);
    setQuery(initialQuery);
    setActive(initialQuery ? 0 : Math.max(0, idx));
    setOpen(true);
    requestAnimationFrame(() => {
      if (withSearch) searchRef.current?.focus();
      else listRef.current?.focus();
      listRef.current
        ?.querySelector<HTMLElement>('[data-active="true"]')
        ?.scrollIntoView?.({ block: 'nearest' });
    });
  }
  function close(refocus = true) {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }
  function choose(o: Option | undefined) {
    if (!o || o.disabled) return;
    if (o.value !== current) {
      const target = { value: o.value, name };
      onChange?.({ target, currentTarget: target } as unknown as ChangeEvent<HTMLSelectElement>);
    }
    close();
  }
  function moveTo(i: number) {
    if (shown.length === 0) return;
    const next = (i + shown.length) % shown.length;
    setActive(next);
    requestAnimationFrame(() =>
      listRef.current
        ?.querySelector<HTMLElement>(`[data-index="${next}"]`)
        ?.scrollIntoView?.({ block: 'nearest' }),
    );
  }

  function onTriggerKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      show();
    } else if (withSearch && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      show(e.key);
    }
  }
  function onPanelKey(e: KeyboardEvent<HTMLDivElement>) {
    const keys: Record<string, () => void> = {
      ArrowDown: () => moveTo(active + 1),
      ArrowUp: () => moveTo(active - 1),
      Home: () => moveTo(0),
      End: () => moveTo(shown.length - 1),
      Enter: () => choose(shown[active]),
      ArrowRight: () => {
        const o = shown[active];
        if (o && hasChildren(o.value)) setExpanded(o.value);
      },
      ArrowLeft: () => {
        const parent = shown[active]?.parent ?? shown[active]?.value;
        setExpanded(undefined);
        setActive(Math.max(0, options.filter((o) => !o.parent).findIndex((o) => o.value === parent)));
      },
      Escape: () => close(),
    };
    if (e.key === 'Tab') {
      close(false);
      return;
    }
    // In the search box the left and right arrows move the cursor.
    const action = withSearch && ['ArrowLeft', 'ArrowRight'].includes(e.key) ? undefined : keys[e.key];
    if (action) {
      e.preventDefault();
      // Escape must not also close the drawer the select sits in.
      e.stopPropagation();
      action();
    }
  }

  return (
    <span hidden={hidden} className={cn('relative block w-full', className)}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : show())}
        onKeyDown={onTriggerKey}
        className={cn(
          variant === 'default'
            ? cn(
                controlClass,
                'flex items-center gap-2 pr-2.5 text-left read-only:bg-surface read-only:text-foreground disabled:bg-surface-muted disabled:text-muted',
                size === 'sm' ? 'h-9' : 'h-10',
                open && 'border-ring ring-3 ring-ring/20',
              )
            : 'flex h-full w-full items-center gap-1.5 px-2.5 text-left text-sm text-foreground outline-none focus-visible:bg-surface-muted disabled:opacity-60',
        )}
        {...aria}
      >
        <span className={cn('min-w-0 flex-1 truncate', (!selected || !current) && 'text-muted')}>
          {selected?.label || placeholder}
        </span>
        <ChevronDown
          aria-hidden
          className={cn('size-4 shrink-0 text-muted transition-transform', open && 'rotate-180')}
        />
      </button>

      <AnchoredPopover
        anchorRef={triggerRef}
        open={open}
        onClose={() => close(false)}
        matchWidth
        minWidth={180}
        onKeyDown={onPanelKey}
      >
        {withSearch && (
          <div className="flex items-center gap-2 border-b px-2.5">
            <Search className="size-4 shrink-0 text-muted" aria-hidden />
            <input
              ref={searchRef}
              type="text"
              role="searchbox"
              aria-label="Search options"
              aria-controls={listId}
              placeholder="Search…"
              maxLength={100}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
            />
          </div>
        )}
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label={aria['aria-label'] ?? 'Options'}
          aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 outline-none"
        >
          {shown.length === 0 && (
            <li className="px-2.5 py-6 text-center text-sm text-muted">No matches</li>
          )}
          {shown.map((o, i) => {
            const header = o.group && o.group !== shown[i - 1]?.group ? o.group : undefined;
            const isSelected = o.value === current;
            return (
              <Fragment key={`${o.group ?? ''}:${o.value}`}>
                {header && (
                  <li
                    role="presentation"
                    className="px-2.5 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted uppercase"
                  >
                    {header}
                  </li>
                )}
                <li
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={o.disabled || undefined}
                  data-index={i}
                  data-active={i === active}
                  aria-expanded={hasChildren(o.value) ? expanded === o.value : undefined}
                  onPointerMove={() => {
                    if (i !== active) setActive(i);
                    if (hasChildren(o.value)) setExpanded(o.value);
                  }}
                  onClick={() => choose(o)}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm select-none',
                    i === active && 'bg-surface-muted',
                    isSelected && 'font-semibold text-primary',
                    o.disabled && 'cursor-not-allowed opacity-50',
                    !o.value && !isSelected && 'text-muted',
                    o.parent && !q && 'pl-7',
                  )}
                >
                  <span className="min-w-0 flex-1 break-words">{o.label}</span>
                  {isSelected && <Check className="size-4 shrink-0" aria-hidden />}
                  {!q && hasChildren(o.value) && (
                    // Opens the list under this option without choosing it (for touch screens).
                    <span
                      aria-hidden
                      className="-my-1.5 -mr-2.5 grid place-items-center px-2.5 py-1.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpanded(expanded === o.value ? undefined : o.value);
                      }}
                    >
                      <ChevronRight className={cn('size-4 text-muted transition-transform', expanded === o.value && 'rotate-90')} />
                    </span>
                  )}
                </li>
              </Fragment>
            );
          })}
        </ul>
      </AnchoredPopover>
    </span>
  );
}
