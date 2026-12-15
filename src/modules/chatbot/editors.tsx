import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ACTIONS, FIELD_TYPES, MAX_DEPTH, MESSAGES, PATTERNS, SYSTEM_KEYS, newId, type Budget, type ChatField, type Content, type Draft, type FieldType, type FlowNode } from './types';

type Change = (patch: Partial<Content>) => void;
const CHOICE: FieldType[] = ['dropdown', 'radio', 'checkbox_group', 'carousel'];
const swap = <T,>(list: T[], a: number, b: number) => {
  const next = [...list];
  [next[a], next[b]] = [next[b]!, next[a]!];
  return next;
};
const numberOrNull = (v: string) => (v.trim() === '' || !Number.isFinite(Number(v)) ? null : Number(v));

function Check({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function Move({ label, onUp, onDown, onDelete }: { label: string; onUp: (() => void) | undefined; onDown: (() => void) | undefined; onDelete: (() => void) | undefined }) {
  return (
    <div className="flex gap-1">
      <Button variant="outline" size="icon" aria-label={`Move ${label} up`} disabled={!onUp} onClick={onUp}>
        <ArrowUp className="size-4" aria-hidden />
      </Button>
      <Button variant="outline" size="icon" aria-label={`Move ${label} down`} disabled={!onDown} onClick={onDown}>
        <ArrowDown className="size-4" aria-hidden />
      </Button>
      <Button variant="outline" size="icon" aria-label={`Delete ${label}`} disabled={!onDelete} onClick={onDelete}>
        <Trash2 className="size-4" aria-hidden />
      </Button>
    </div>
  );
}

export function FieldsEditor({ content, change }: { content: Content; change: Change }) {
  const { fields } = content;
  const set = (i: number, patch: Partial<ChatField>) => change({ fields: fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
  return (
    <div className="flex flex-col gap-3">
      {fields.map((f, i) => {
        const system = SYSTEM_KEYS.includes(f.key);
        const textual = ['short_text', 'long_text'].includes(f.type) && f.key !== 'name';
        return (
          <Card key={f.key}>
            <details>
              <summary className="flex cursor-pointer items-center gap-3 p-4 text-sm">
                <span className="font-semibold">{f.label || 'Untitled field'}</span>
                <span className="text-muted">
                  {FIELD_TYPES[f.type]}
                  {f.required ? ' · required' : ''}
                  {system ? ' · system' : ''}
                  {f.enabled ? '' : ' · hidden'}
                </span>
              </summary>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                <Field label="Label">
                  <Input value={f.label} maxLength={80} onChange={(e) => set(i, { label: e.target.value })} />
                </Field>
                <Field label="Type">
                  <Select value={f.type} disabled={system} onChange={(e) => set(i, { type: e.target.value as FieldType })}>
                    {Object.entries(FIELD_TYPES).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Placeholder">
                  <Input value={f.placeholder} maxLength={80} onChange={(e) => set(i, { placeholder: e.target.value })} />
                </Field>
                <Field label="Help text">
                  <Input value={f.help} maxLength={160} onChange={(e) => set(i, { help: e.target.value })} />
                </Field>
                <Field label="Error message" hint="Empty: the standard message.">
                  <Input value={f.errorMessage} maxLength={160} onChange={(e) => set(i, { errorMessage: e.target.value })} />
                </Field>
                {CHOICE.includes(f.type) && f.key !== 'location' && f.key !== 'budget' && (
                  <Field label="Options" hint="One per line.">
                    <Textarea value={f.options.join('\n')} rows={4} onChange={(e) => set(i, { options: e.target.value.split('\n') })} />
                  </Field>
                )}
                {(f.key === 'location' || f.key === 'budget') && <p className="self-center text-sm text-muted">Options are set under “Locations & budgets”.</p>}
                {textual && (
                  <>
                    <Field label="Minimum length">
                      <Input type="number" min={0} value={f.validation.minLength ?? ''} onChange={(e) => set(i, { validation: { ...f.validation, minLength: numberOrNull(e.target.value) } })} />
                    </Field>
                    <Field label="Maximum length" hint="At most 1000.">
                      <Input type="number" min={0} max={1000} value={f.validation.maxLength ?? ''} onChange={(e) => set(i, { validation: { ...f.validation, maxLength: numberOrNull(e.target.value) } })} />
                    </Field>
                    <Field label="Pattern">
                      <Select value={f.validation.pattern ?? ''} onChange={(e) => set(i, { validation: { ...f.validation, pattern: (e.target.value || null) as ChatField['validation']['pattern'] } })}>
                        <option value="">Any text</option>
                        {Object.entries(PATTERNS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </>
                )}
                {f.type === 'number' && (
                  <>
                    <Field label="Minimum">
                      <Input type="number" value={f.validation.min ?? ''} onChange={(e) => set(i, { validation: { ...f.validation, min: numberOrNull(e.target.value) } })} />
                    </Field>
                    <Field label="Maximum">
                      <Input type="number" value={f.validation.max ?? ''} onChange={(e) => set(i, { validation: { ...f.validation, max: numberOrNull(e.target.value) } })} />
                    </Field>
                  </>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                  <div className="flex gap-4">
                    <Check label="Required" checked={f.required} disabled={system} onChange={(required) => set(i, { required })} />
                    <Check label="Shown" checked={f.enabled} disabled={system} onChange={(enabled) => set(i, { enabled })} />
                  </div>
                  <Move
                    label={f.label}
                    onUp={i > 0 ? () => change({ fields: swap(fields, i, i - 1) }) : undefined}
                    onDown={i < fields.length - 1 ? () => change({ fields: swap(fields, i, i + 1) }) : undefined}
                    onDelete={system ? undefined : () => change({ fields: fields.filter((_, j) => j !== i) })}
                  />
                </div>
              </CardContent>
            </details>
          </Card>
        );
      })}
      <Button
        variant="outline"
        className="self-start"
        onClick={() =>
          change({
            fields: [
              ...fields,
              { key: newId('field'), label: 'New field', type: 'short_text', placeholder: '', help: '', required: false, enabled: true, options: [], validation: { minLength: null, maxLength: null, min: null, max: null, pattern: null }, errorMessage: '' },
            ],
          })
        }
      >
        <Plus className="size-4" aria-hidden /> Add field
      </Button>
    </div>
  );
}

const inr = (n: number | null) => (n === null ? 'No limit' : n >= 1e7 ? `₹${+(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(2)} L` : `₹${n}`);

export function BudgetsEditor({ content, change, localities }: { content: Content; change: Change; localities: Draft['localities'] }) {
  const { budgets, locations, settings } = content;
  const set = (i: number, patch: Partial<Budget>) => change({ budgets: budgets.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle>Locations shown</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <Check label="Visitors may choose more than one location" checked={settings.locationMultiple !== false} onChange={(locationMultiple) => change({ settings: { ...settings, locationMultiple } })} />
          </div>
          {localities.length === 0 && <p className="text-sm text-muted">Publish localities under Properties → Localities first.</p>}
          {localities.map((l) => (
            <Check key={l.value} label={l.label} checked={locations.includes(l.value)} onChange={(on) => change({ locations: on ? [...locations, l.value] : locations.filter((x) => x !== l.value) })} />
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Budget ranges (₹)</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Check label="Visitors may choose more than one range" checked={settings.budgetMultiple} onChange={(budgetMultiple) => change({ settings: { ...settings, budgetMultiple } })} />
          {budgets.map((b, i) => (
            <div key={b.id} className="grid items-start gap-2 border-t pt-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Field label="Label">
                <Input value={b.label} maxLength={60} onChange={(e) => set(i, { label: e.target.value })} />
              </Field>
              <Field label="Minimum" hint={inr(b.min)}>
                <Input type="number" min={0} value={b.min} onChange={(e) => set(i, { min: numberOrNull(e.target.value) ?? 0 })} />
              </Field>
              <Field label="Maximum" hint={inr(b.max)}>
                <Input type="number" min={0} value={b.max ?? ''} onChange={(e) => set(i, { max: numberOrNull(e.target.value) })} />
              </Field>
              <div className="sm:pt-6">
                <Move
                  label={b.label}
                  onUp={i > 0 ? () => change({ budgets: swap(budgets, i, i - 1) }) : undefined}
                  onDown={i < budgets.length - 1 ? () => change({ budgets: swap(budgets, i, i + 1) }) : undefined}
                  onDelete={() => change({ budgets: budgets.filter((_, j) => j !== i) })}
                />
              </div>
            </div>
          ))}
          <Button variant="outline" className="self-start" onClick={() => change({ budgets: [...budgets, { id: newId('b'), label: 'New range', min: budgets.at(-1)?.max ?? 0, max: null }] })}>
            <Plus className="size-4" aria-hidden /> Add range
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export function FlowEditor({ content, change }: { content: Content; change: Change }) {
  const { nodes } = content;
  const set = (id: string, patch: Partial<FlowNode>) => change({ nodes: nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) });
  const add = (parentId: string | null) => change({ nodes: [...nodes, { id: newId('q'), parentId, label: 'New option', answer: '', action: 'answer', url: '', enabled: true }] });
  const remove = (id: string) => {
    const gone = new Set([id]);
    for (let i = 0; i <= MAX_DEPTH; i++) for (const n of nodes) if (n.parentId && gone.has(n.parentId)) gone.add(n.id);
    change({ nodes: nodes.filter((n) => !gone.has(n.id)) });
  };

  function branch(parentId: string | null, depth: number) {
    const siblings = nodes.filter((n) => n.parentId === parentId);
    return siblings.map((n, i) => {
      const move = (other: FlowNode) => () => change({ nodes: swap(nodes, nodes.indexOf(n), nodes.indexOf(other)) });
      return (
        <div key={n.id} className="flex flex-col gap-2">
          <Card>
            <CardContent className="grid gap-3 pt-4 sm:grid-cols-2">
              <Field label="Button label">
                <Input value={n.label} maxLength={80} onChange={(e) => set(n.id, { label: e.target.value })} />
              </Field>
              <Field label="When chosen">
                <Select value={n.action ?? ''} onChange={(e) => set(n.id, { action: (e.target.value || null) as FlowNode['action'] })}>
                  <option value="">Choose an action</option>
                  {Object.entries(ACTIONS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
              {(n.action === 'answer' || n.action === 'menu') && (
                <Field label={n.action === 'answer' ? 'Answer' : 'Message above the options (optional)'} className="sm:col-span-2">
                  <Textarea value={n.answer} maxLength={1000} rows={2} onChange={(e) => set(n.id, { answer: e.target.value })} />
                </Field>
              )}
              {n.action === 'link' && (
                <Field label="Link" hint="https://… or a page such as /contact" className="sm:col-span-2">
                  <Input value={n.url} maxLength={300} onChange={(e) => set(n.id, { url: e.target.value })} />
                </Field>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                <div className="flex items-center gap-3">
                  <Check label="Shown" checked={n.enabled} onChange={(enabled) => set(n.id, { enabled })} />
                  {depth < MAX_DEPTH && (n.action === 'menu' || n.action === 'answer') && (
                    <Button variant="ghost" size="sm" onClick={() => add(n.id)}>
                      <Plus className="size-4" aria-hidden /> Add follow-up
                    </Button>
                  )}
                </div>
                <Move label={n.label} onUp={i > 0 ? move(siblings[i - 1]!) : undefined} onDown={i < siblings.length - 1 ? move(siblings[i + 1]!) : undefined} onDelete={() => remove(n.id)} />
              </div>
            </CardContent>
          </Card>
          {nodes.some((x) => x.parentId === n.id) && <div className="ml-4 flex flex-col gap-2 border-l pl-4">{branch(n.id, depth + 1)}</div>}
        </div>
      );
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">“Back to main menu” and “Connect with customer support” are always offered.</p>
      {branch(null, 1)}
      <Button variant="outline" className="self-start" onClick={() => add(null)}>
        <Plus className="size-4" aria-hidden /> Add question
      </Button>
    </div>
  );
}

export function MessagesEditor({ content, change }: { content: Content; change: Change }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 pt-5">
        {(Object.keys(MESSAGES) as (keyof typeof MESSAGES)[]).map((key) => (
          <Field key={key} label={MESSAGES[key]}>
            <Textarea value={content.messages[key]} rows={2} maxLength={key === 'welcome' ? 500 : 200} onChange={(e) => change({ messages: { ...content.messages, [key]: e.target.value } })} />
          </Field>
        ))}
        <Field label="Remind managers about an unassigned call back after (minutes)">
          <Input type="number" min={1} max={1440} value={content.settings.reminderMinutes} onChange={(e) => change({ settings: { ...content.settings, reminderMinutes: Math.min(1440, Math.max(1, Math.round(Number(e.target.value) || 1))) } })} />
        </Field>
      </CardContent>
    </Card>
  );
}

/** The form roughly as the visitor sees it (not interactive). */
export function Preview({ content, localities }: { content: Content; localities: Draft['localities'] }) {
  const options = (f: ChatField) =>
    f.key === 'location' ? localities.filter((l) => content.locations.includes(l.value)).map((l) => l.label) : f.key === 'budget' ? content.budgets.map((b) => b.label) : f.options.filter(Boolean);
  // Stays on screen beside the field list, and scrolls to a field that has just been added.
  const box = useRef<HTMLDivElement>(null);
  const count = content.fields.length;
  const before = useRef(count);
  useEffect(() => {
    const added = count > before.current;
    before.current = count;
    if (added) box.current?.querySelector('[data-field]:last-of-type')?.scrollIntoView?.({ block: 'nearest' });
  }, [count]);
  return (
    <Card ref={box} aria-label="Form preview" className="self-start lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
      <CardHeader>
        <CardTitle>Preview</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <p className="rounded-lg bg-surface-muted p-3">{content.messages.welcome}</p>
        <p className="font-semibold">{content.messages.formIntro}</p>
        {content.fields
          .filter((f) => f.enabled)
          .map((f) => (
            <div key={f.key} data-field>
              <p className="font-medium">
                {f.label}
                {f.required && <span className="text-danger"> *</span>}
              </p>
              {f.type === 'carousel' || f.type === 'radio' || f.type === 'checkbox_group' ? (
                <div className="flex gap-2 overflow-x-auto py-1">
                  {options(f).map((o) => (
                    <span key={o} className="shrink-0 rounded-lg border px-3 py-1.5">
                      {o}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="mt-1 min-h-9 rounded-lg border px-3 py-2 text-muted">{f.type === 'dropdown' ? `${options(f)[0] ?? 'No options'} ▾` : f.placeholder}</div>
              )}
              {f.help && <p className="text-xs text-muted">{f.help}</p>}
            </div>
          ))}
        <p className="text-xs text-muted">☐ {content.messages.consent}</p>
      </CardContent>
    </Card>
  );
}
