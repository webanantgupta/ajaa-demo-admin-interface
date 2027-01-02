import type { FieldSpec } from '@/lib/types';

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
