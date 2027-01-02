import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ChevronRight, FileText, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { api } from '@/lib/api';
import type { EntryList, FieldSpec, ImageValue } from '@/lib/types';
import { cn } from '@/lib/utils';
import { MediaPicker } from '../media/media-picker';
import { IconPicker } from './icon-picker';
import { emptyObject } from './options';

export type Errors = Record<string, string>;
type Obj = Record<string, unknown>;

const errorsUnder = (errors: Errors, path: string) => Object.keys(errors).filter((k) => k === path || k.startsWith(`${path}.`)).length;

function move<T>(arr: T[], from: number, to: number): T[] {
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

/** Small icon buttons for list rows (move up / down / remove). */
function RowTools({ index, count, onMove, onRemove, label }: { index: number; count: number; onMove: (to: number) => void; onRemove: () => void; label: string }) {
  const btn = 'grid size-7 place-items-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground disabled:opacity-30';
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      <button type="button" className={btn} disabled={index === 0} onClick={() => onMove(index - 1)} aria-label={`Move ${label} up`}>
        <ArrowUp className="size-3.5" />
      </button>
      <button type="button" className={btn} disabled={index === count - 1} onClick={() => onMove(index + 1)} aria-label={`Move ${label} down`}>
        <ArrowDown className="size-3.5" />
      </button>
      <button type="button" className={cn(btn, 'hover:text-danger')} onClick={onRemove} aria-label={`Remove ${label}`}>
        <Trash2 className="size-3.5" />
      </button>
    </span>
  );
}

/** Every field of an object, in spec order. */
export function ObjectEditor({ fields, value, onChange, path, errors }: { fields: FieldSpec[]; value: Obj; onChange: (v: Obj) => void; path: string; errors: Errors }) {
  return (
    <div className="flex flex-col gap-4">
      {fields.map((f) => (
        <FieldEditor
          key={f.key}
          field={f}
          value={value?.[f.key]}
          path={`${path}.${f.key}`}
          errors={errors}
          onChange={(v) => {
            const next = { ...value };
            if (v === undefined) delete next[f.key];
            else next[f.key] = v;
            onChange(next);
          }}
        />
      ))}
    </div>
  );
}

export function FieldEditor({ field: f, value, onChange, path, errors }: { field: FieldSpec; value: unknown; onChange: (v: unknown) => void; path: string; errors: Errors }) {
  const error = errors[path];
  const required = f.required !== false;
  const common = { label: f.label, required: required && f.kind !== 'boolean', error, hint: f.hint };

  switch (f.kind) {
    case 'date':
      return (
        <Field {...common}>
          <DatePicker
            value={typeof value === 'string' ? value : ''}
            disabled={f.readonly}
            onChange={(v) => onChange(v === '' && !required ? undefined : v)}
          />
        </Field>
      );
    case 'text':
    case 'url':
      return (
        <Field {...common}>
          <Input
            type="text"
            value={typeof value === 'string' ? value : ''}
            readOnly={f.readonly}
            maxLength={'max' in f ? f.max : undefined}
            placeholder={f.kind === 'url' ? '/page or https://…' : undefined}
            onChange={(e) => onChange(e.target.value === '' && !required ? undefined : e.target.value)}
          />
        </Field>
      );
    case 'textarea':
      return (
        <Field {...common}>
          <Textarea value={typeof value === 'string' ? value : ''} maxLength={f.max ?? 5000} rows={(f.max ?? 0) > 5000 ? 16 : 3} className={(f.max ?? 0) > 5000 ? 'font-mono text-xs' : undefined} readOnly={f.readonly} onChange={(e) => onChange(e.target.value === '' && !required ? undefined : e.target.value)} />
        </Field>
      );
    case 'number':
      return (
        <Field {...common}>
          <Input
            type="number"
            value={typeof value === 'number' ? String(value) : ''}
            min={f.min}
            max={f.max}
            step={f.step ?? 1}
            onChange={(e) => onChange(e.target.value === '' ? (required ? 0 : undefined) : Number(e.target.value))}
          />
        </Field>
      );
    case 'boolean':
      return (
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={value === true} onChange={(e) => onChange(e.target.checked ? true : required ? false : undefined)} />
          {f.label}
        </label>
      );
    case 'icon':
      return (
        <Field {...common}>
          <IconPicker label={f.label} value={typeof value === 'string' ? value : undefined} optional={!required} onChange={onChange} />
        </Field>
      );
    case 'select': {
      const options = f.options;
      return (
        <Field {...common}>
          <Select value={typeof value === 'string' ? value : ''} searchable={options.length > 8} onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}>
            {!required && <option value="">None</option>}
            {options.map((o) => (
              <option key={o.value} value={o.value} data-parent={'parent' in o ? o.parent : undefined}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
      );
    }
    case 'cell': {
      const mode = value === true ? 'yes' : value === false ? 'no' : 'text';
      return (
        <Field {...common}>
          <div className="flex gap-2">
            <Select value={mode} className="w-36" onChange={(e) => onChange(e.target.value === 'yes' ? true : e.target.value === 'no' ? false : '')}>
              <option value="yes">✓ Yes</option>
              <option value="no">✗ No</option>
              <option value="text">Text</option>
            </Select>
            {mode === 'text' && <Input value={typeof value === 'string' ? value : ''} maxLength={80} onChange={(e) => onChange(e.target.value)} placeholder="e.g. Partial" />}
          </div>
        </Field>
      );
    }
    case 'entryRef':
      return <RefField field={f} value={value} onChange={onChange} common={common} />;
    case 'entryRefs':
      return <RefsField field={f} value={value} onChange={onChange} error={error} />;
    case 'image':
      return <ImageField value={value as ImageValue | undefined} onChange={onChange} common={common} />;
    case 'file':
      return <ImageField kind="document" value={value as ImageValue | undefined} onChange={onChange} common={common} />;
    case 'stringList': {
      const items = Array.isArray(value) ? (value as string[]) : [];
      return (
        <Section title={f.label} hint={f.hint} error={error}>
          <ul className="flex flex-col gap-2">
            {items.map((item, i) => (
              <li key={i} className="flex items-center gap-2">
                {f.multiline ? (
                  <Textarea
                    rows={4}
                    value={item}
                    maxLength={f.max ?? 500}
                    aria-label={`${f.itemLabel} ${i + 1}`}
                    aria-invalid={errors[`${path}.${i}`] ? true : undefined}
                    onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                ) : (
                  <Input
                    value={item}
                    maxLength={f.max ?? 500}
                    aria-label={`${f.itemLabel} ${i + 1}`}
                    aria-invalid={errors[`${path}.${i}`] ? true : undefined}
                    onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                )}
                <RowTools index={i} count={items.length} label={f.itemLabel.toLowerCase()} onMove={(to) => onChange(move(items, i, to))} onRemove={() => onChange(items.filter((_, j) => j !== i))} />
              </li>
            ))}
          </ul>
          <Button variant="outline" size="sm" className="self-start" onClick={() => onChange([...items, ''])} disabled={f.maxItems !== undefined && items.length >= f.maxItems}>
            <Plus className="size-4" aria-hidden /> Add {f.itemLabel.toLowerCase()}
          </Button>
        </Section>
      );
    }
    case 'list': {
      const items = Array.isArray(value) ? (value as Obj[]) : [];
      if (!required && items.length === 0 && value === undefined) {
        // An optional list (e.g. the chat animation) starts empty.
      }
      return (
        <Section title={f.label} hint={f.hint} error={error}>
          <ul className="flex flex-col gap-2">
            {items.map((item, i) => (
              <ListItem
                key={i}
                title={(f.titleKey && typeof item[f.titleKey] === 'string' && (item[f.titleKey] as string)) || `${f.itemLabel} ${i + 1}`}
                errorCount={errorsUnder(errors, `${path}.${i}`)}
                tools={<RowTools index={i} count={items.length} label={f.itemLabel.toLowerCase()} onMove={(to) => onChange(move(items, i, to))} onRemove={() => onChange(items.filter((_, j) => j !== i))} />}
              >
                <ObjectEditor fields={f.fields} value={item} path={`${path}.${i}`} errors={errors} onChange={(v) => onChange(items.map((x, j) => (j === i ? v : x)))} />
              </ListItem>
            ))}
          </ul>
          <Button variant="outline" size="sm" className="self-start" onClick={() => onChange([...items, emptyObject(f.fields)])} disabled={f.maxItems !== undefined && items.length >= f.maxItems}>
            <Plus className="size-4" aria-hidden /> Add {f.itemLabel.toLowerCase()}
          </Button>
        </Section>
      );
    }
    case 'object':
      return (
        <Section title={f.label} hint={f.hint} error={error} boxed>
          <ObjectEditor fields={f.fields} value={(value as Obj) ?? {}} path={path} errors={errors} onChange={onChange} />
        </Section>
      );
    case 'blocks':
    case 'rich':
      return <BlocksEditor mode={f.kind} value={Array.isArray(value) ? (value as Obj[]) : []} onChange={onChange} path={path} errors={errors} label={f.label} />;
    case 'article':
      return <BlocksEditor mode="article" value={Array.isArray(value) ? (value as Obj[]) : []} onChange={onChange} path={path} errors={errors} label={f.label} hint={f.hint} />;
  }
}

function Section({ title, hint, error, boxed, children }: { title: string; hint?: string; error?: string; boxed?: boolean; children: ReactNode }) {
  return (
    <fieldset className={cn('flex min-w-0 flex-col gap-3', boxed && 'rounded-xl border bg-surface-muted/30 p-4')}>
      <legend className="text-sm font-semibold text-primary">{title}</legend>
      {/* A legend without a border sits in the first line of the fieldset: pull the hint up only inside a box. */}
      {hint && <p className={cn('text-xs text-muted', boxed ? '-mt-2' : 'mt-3.5')}>{hint}</p>}
      {error && <p className="text-sm text-danger">{error}</p>}
      {children}
    </fieldset>
  );
}

function ListItem({ title, errorCount, tools, children }: { title: string; errorCount: number; tools: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <li className={cn('rounded-lg border bg-surface', errorCount > 0 && 'border-danger')}>
      <div className="flex items-center gap-2 px-2 py-1.5">
        <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <ChevronRight className={cn('size-4 shrink-0 text-muted transition-transform', open && 'rotate-90')} aria-hidden />
          <span className="truncate font-medium">{title}</span>
          {errorCount > 0 && <span className="shrink-0 rounded-full bg-danger/10 px-2 text-xs font-semibold text-danger">{errorCount} to fix</span>}
        </button>
        {tools}
      </div>
      {open && <div className="border-t p-3">{children}</div>}
    </li>
  );
}

function RefField({ field, value, onChange, common }: { field: Extract<FieldSpec, { kind: 'entryRef' }>; value: unknown; onChange: (v: unknown) => void; common: { label: string; required: boolean; error?: string; hint?: string } }) {
  const options = useQuery({
    queryKey: ['cms', 'entries', field.refType, 'options'],
    queryFn: () => api<EntryList>('/cms/entries', { query: { type: field.refType, pageSize: 200 } }),
  });
  return (
    <Field {...common}>
      <Select value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose…</option>
        {(options.data?.items ?? []).map((o) => (
          <option key={o.id} value={o.slug}>
            {o.title}
            {o.isLive ? '' : ' (not published)'}
          </option>
        ))}
      </Select>
    </Field>
  );
}

/** Several entries of one type, kept in order: chosen ones as removable, re-orderable rows, the rest in a picker. */
function RefsField({ field, value, onChange, error }: { field: Extract<FieldSpec, { kind: 'entryRefs' }>; value: unknown; onChange: (v: unknown) => void; error?: string }) {
  const options = useQuery({
    queryKey: ['cms', 'entries', field.refType, 'options'],
    queryFn: () => api<EntryList>('/cms/entries', { query: { type: field.refType, pageSize: 200 } }),
  });
  const chosen = Array.isArray(value) ? (value as string[]) : [];
  const all = options.data?.items ?? [];
  const label = (slug: string) => {
    const o = all.find((x) => x.slug === slug);
    return o ? `${o.title}${o.isLive ? '' : ' (not published)'}` : `${slug} (missing)`;
  };
  const rest = all.filter((o) => !chosen.includes(o.slug));
  const full = field.maxItems !== undefined && chosen.length >= field.maxItems;
  return (
    <Section title={field.label} hint={field.hint} error={error}>
      {chosen.length > 0 && (
        <ul className="flex flex-col gap-2">
          {chosen.map((slug, i) => (
            <li key={slug} className="flex items-center gap-2 rounded-lg border bg-surface px-3 py-1.5 text-sm">
              <span className="min-w-0 flex-1 truncate">{label(slug)}</span>
              <RowTools index={i} count={chosen.length} label="link" onMove={(to) => onChange(move(chosen, i, to))} onRemove={() => onChange(chosen.filter((_, j) => j !== i))} />
            </li>
          ))}
        </ul>
      )}
      <Select
        value=""
        className="self-start"
        disabled={full || rest.length === 0}
        searchable={rest.length > 8}
        aria-label={`Add to ${field.label.toLowerCase()}`}
        onChange={(e) => e.target.value && onChange([...chosen, e.target.value])}
      >
        <option value="">{full ? 'Limit reached' : rest.length === 0 ? 'Nothing more to add' : 'Add…'}</option>
        {rest.map((o) => (
          <option key={o.id} value={o.slug}>
            {o.title}
            {o.isLive ? '' : ' (not published)'}
          </option>
        ))}
      </Select>
    </Section>
  );
}

function ImageField({ value, onChange, common, kind = 'image' }: { value: ImageValue | undefined | null; onChange: (v: unknown) => void; common: { label: string; required: boolean; error?: string; hint?: string }; kind?: 'image' | 'document' }) {
  const [picking, setPicking] = useState(false);
  const doc = kind === 'document';
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">
        {common.label}
        {common.required && <span className="text-danger"> *</span>}
      </span>
      {common.hint && <span className="text-xs text-muted">{common.hint}</span>}
      {value ? (
        <div className="flex items-center gap-3 rounded-lg border p-2">
          {doc ? (
            <span className="grid size-20 place-items-center rounded-md bg-surface-muted text-muted">
              <FileText className="size-8" aria-hidden />
            </span>
          ) : (
            <img src={value.url} alt="" className="size-20 rounded-md object-cover" />
          )}
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate">{value.alt}</p>
            <div className="mt-1 flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setPicking(true)}>
                Change
              </Button>
              {doc && (
                <Button size="sm" variant="ghost" onClick={() => window.open(value.url, '_blank', 'noopener')}>
                  Open
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => onChange(undefined)}>
                <X className="size-4" aria-hidden /> Remove
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <Button variant="outline" className="self-start" onClick={() => setPicking(true)}>
          {doc ? <FileText className="size-4" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />} {doc ? 'Choose PDF' : 'Choose image'}
        </Button>
      )}
      {common.error && <p className="text-sm text-danger">{common.error}</p>}
      <MediaPicker kind={kind} open={picking} onClose={() => setPicking(false)} onPick={(v) => onChange(v)} />
    </div>
  );
}

/** Short-form article blocks (h, p, ul, ol, note): the same shape as the API's blocks field. */
const BLOCK_KINDS = [
  { key: 'h', label: 'Heading' },
  { key: 'p', label: 'Paragraph' },
  { key: 'ul', label: 'Bullet list' },
  { key: 'ol', label: 'Numbered list' },
  { key: 'note', label: 'Note box' },
] as const;
/** Policy text: sub-headings and tables, inline **bold** and [links](/path). */
const RICH_KINDS = [
  { key: 'p', label: 'Paragraph' },
  { key: 'h3', label: 'Sub-heading' },
  { key: 'ul', label: 'Bullet list' },
  { key: 'ol', label: 'Numbered list' },
  { key: 'table', label: 'Table' },
  { key: 'tip', label: 'Tip box' },
  { key: 'box', label: 'Details box' },
] as const;
/** Blog articles: the API's `article` field (H1–H6, images, embeds, quotes, tables). */
const ARTICLE_KINDS = [
  { key: 'p', label: 'Paragraph' },
  { key: 'h1', label: 'Heading 1' },
  { key: 'h2', label: 'Heading 2' },
  { key: 'h3', label: 'Heading 3' },
  { key: 'h4', label: 'Heading 4' },
  { key: 'h5', label: 'Heading 5' },
  { key: 'h6', label: 'Heading 6' },
  { key: 'ul', label: 'Bullet list' },
  { key: 'ol', label: 'Numbered list' },
  { key: 'quote', label: 'Quote' },
  { key: 'image', label: 'Image' },
  { key: 'embed', label: 'Video / map' },
  { key: 'table', label: 'Table' },
] as const;
type BlockKind = (typeof BLOCK_KINDS)[number]['key'] | (typeof RICH_KINDS)[number]['key'] | (typeof ARTICLE_KINDS)[number]['key'];
const kindOf = (b: Obj) => (Object.keys(b)[0] ?? 'p') as BlockKind;
const isHeading = (k: BlockKind) => k === 'h' || /^h[1-6]$/.test(k);
const isList = (k: BlockKind) => k === 'ul' || k === 'ol' || k === 'box';

type Table = { head: string[]; rows: string[][] };
const NEW_TABLE: Table = { head: ['Column 1', 'Column 2'], rows: [['', '']] };
const tableToText = (t: Table) => [t.head, ...t.rows].map((r) => r.join(' | ')).join('\n');
const textToTable = (s: string): Table => {
  const lines = s.split('\n').map((l) => l.split('|').map((c) => c.trim()));
  return { head: lines[0] ?? [''], rows: lines.slice(1).filter((r) => r.some(Boolean)) };
};
const newBlock = (k: BlockKind): Obj => (k === 'table' ? { table: NEW_TABLE } : isList(k) ? { [k]: [''] } : k === 'image' ? { image: null } : { [k]: '' });

/** Body text as typed blocks (rendered by the website as React, never as raw HTML). */
function BlocksEditor({ value, onChange, path, errors, label, hint, mode = 'blocks' }: { value: Obj[]; onChange: (v: unknown) => void; path: string; errors: Errors; label: string; hint?: string; mode?: 'blocks' | 'rich' | 'article' }) {
  const kinds: readonly { key: BlockKind; label: string }[] = mode === 'rich' ? RICH_KINDS : mode === 'article' ? ARTICLE_KINDS : BLOCK_KINDS;
  const set = (i: number, b: Obj) => onChange(value.map((x, j) => (j === i ? b : x)));
  const convert = (b: Obj, to: BlockKind): Obj => {
    const from = kindOf(b);
    const v = b[from];
    if (to === 'table' || to === 'image') return newBlock(to);
    const text = from === 'table' ? tableToText(v as Table) : from === 'image' ? '' : Array.isArray(v) ? (v as string[]).join('\n') : String(v ?? '');
    if (isList(to)) return { [to]: text.split('\n').filter(Boolean).length ? text.split('\n').filter(Boolean) : [''] };
    return to === 'embed' ? { embed: '' } : { [to]: text };
  };
  return (
    <Section title={label} hint={hint} error={errors[path]}>
      {mode !== 'blocks' && <p className="-mt-1 text-xs text-muted">Inline formatting: **bold**{mode === 'article' ? ', *italic*' : ''} and [link text](/page or https://…).</p>}
      <ol className="flex flex-col gap-3">
        {value.map((b, i) => {
          const k = kindOf(b);
          const v = b[k];
          const bad = errorsUnder(errors, `${path}.${i}`) > 0;
          return (
            <li key={i} className={cn('rounded-lg border bg-surface p-3', bad && 'border-danger')}>
              <div className="mb-2 flex items-center gap-2">
                <Select value={k} size="sm" className="w-40" onChange={(e) => set(i, convert(b, e.target.value as BlockKind))}>
                  {kinds.map((x) => (
                    <option key={x.key} value={x.key}>
                      {x.label}
                    </option>
                  ))}
                </Select>
                <span className="flex-1" />
                <RowTools index={i} count={value.length} label="block" onMove={(to) => onChange(move(value, i, to))} onRemove={() => onChange(value.filter((_, j) => j !== i))} />
              </div>
              {k === 'table' ? (
                <Textarea
                  rows={5}
                  value={tableToText(v as Table)}
                  aria-label="Table: one row per line, cells separated by |; the first line is the header"
                  onChange={(e) => set(i, { table: textToTable(e.target.value) })}
                />
              ) : k === 'image' ? (
                <div className="flex flex-col gap-2">
                  <ImageField value={v as ImageValue | null} common={{ label: 'Image', required: true }} onChange={(img) => set(i, { image: img ?? null, ...(b.caption ? { caption: b.caption } : {}) })} />
                  <Input value={String(b.caption ?? '')} maxLength={200} placeholder="Caption (optional)" aria-label="Image caption" onChange={(e) => set(i, { image: v ?? null, ...(e.target.value ? { caption: e.target.value } : {}) })} />
                </div>
              ) : k === 'embed' ? (
                <div className="flex flex-col gap-2">
                  <Input value={String(v ?? '')} maxLength={500} placeholder="https://www.youtube.com/watch?v=… (YouTube, Vimeo, Instagram or Google Maps)" aria-label="Video or map link" onChange={(e) => set(i, { embed: e.target.value, ...(b.caption ? { caption: b.caption } : {}) })} />
                  <Input value={String(b.caption ?? '')} maxLength={200} placeholder="Caption (optional)" aria-label="Embed caption" onChange={(e) => set(i, { embed: v ?? '', ...(e.target.value ? { caption: e.target.value } : {}) })} />
                </div>
              ) : isList(k) ? (
                <Textarea
                  rows={4}
                  value={(v as string[]).join('\n')}
                  aria-label={k === 'box' ? 'Box lines, one per line' : `${k === 'ul' ? 'Bullet' : 'Numbered'} list items, one per line`}
                  placeholder="One item per line"
                  onChange={(e) => set(i, { [k]: e.target.value.split('\n') })}
                  onBlur={(e) => set(i, { [k]: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean) })}
                />
              ) : isHeading(k) ? (
                <Input value={String(v ?? '')} maxLength={200} className="font-semibold" aria-label="Heading" onChange={(e) => set(i, { [k]: e.target.value })} />
              ) : (
                <Textarea rows={k === 'p' ? 4 : 3} value={String(v ?? '')} maxLength={k === 'quote' ? 2000 : 5000} aria-label={k === 'tip' ? 'Tip' : k === 'note' ? 'Note' : k === 'quote' ? 'Quote' : 'Paragraph'} onChange={(e) => set(i, { [k]: e.target.value })} />
              )}
              {bad && <p className="mt-1 text-sm text-danger">{Object.entries(errors).find(([key]) => key.startsWith(`${path}.${i}`))?.[1]}</p>}
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2">
        {kinds.map((x) => (
          <Button key={x.key} variant="outline" size="sm" onClick={() => onChange([...value, newBlock(x.key)])}>
            <Plus className="size-4" aria-hidden /> {x.label}
          </Button>
        ))}
      </div>
    </Section>
  );
}
