import type { FieldSpec } from '@/lib/types';

/** Same list as the API's (backend/src/modules/cms/fields.ts) and the website's (Icons.jsx); the API validates every value again. */
export const ICONS = [
  'home', 'building', 'plot', 'store', 'bed', 'area', 'key', 'pin', 'map',
  'chart', 'shield', 'doc', 'bank', 'tag', 'users', 'award', 'check', 'spark', 'heart',
  'phone', 'mail', 'clock', 'search',
] as const;

/** "checkCircle" → "Check circle" */
export const humanize = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ').replace(/^./, (c) => c.toUpperCase()).replace(/ (\w)/g, (_m, c: string) => ` ${c.toLowerCase()}`);

/** Empty value for a new list item (mirrors the API's emptyValue). */
export function emptyValue(f: FieldSpec): unknown {
  if (f.required === false && f.kind !== 'list' && f.kind !== 'stringList' && f.kind !== 'entryRefs') return undefined;
  switch (f.kind) {
    case 'number':
      return 'min' in f && f.min !== undefined ? f.min : 0;
    case 'boolean':
      return false;
    case 'select':
      return f.options[0]?.value ?? '';
    case 'icon':
      return 'check';
    case 'cell':
      return true;
    case 'image':
    case 'file':
      return undefined;
    case 'article':
    case 'blocks':
    case 'rich':
    case 'stringList':
    case 'list':
    case 'entryRefs':
      return [];
    case 'object':
      return emptyObject(f.fields);
    default:
      return '';
  }
}

export function emptyObject(fields: FieldSpec[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = emptyValue(f);
    if (v !== undefined) out[f.key] = v;
  }
  return out;
}
