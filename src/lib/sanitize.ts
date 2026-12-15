/**
 * Input sanitising, applied as people type (see `components/ui/input.tsx`). It is a first line
 * only: the API validates and stores every value itself, and React escapes everything it renders.
 * What it removes is what no field ever needs: control and invisible characters (zero-width,
 * bidi overrides, which can disguise text), markup-looking `<tag` sequences, and characters a
 * field of that kind cannot contain (letters in a phone number, spaces in an email address).
 */

/** What a field holds; decides which characters it keeps. */
export type FieldKind =
  | 'text'
  | 'multiline'
  | 'name'
  | 'code'
  | 'email'
  | 'phone'
  | 'url'
  | 'domains'
  | 'number'
  | 'search';

// Control characters except tab/newline, plus zero-width and bidi-override characters.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;
/** `<` that starts a tag, comment or processing instruction; "a < b" is left alone. */
const TAG_START = /<(?=[a-zA-Z/!?])/g;

export function sanitizeInput(value: string, kind: FieldKind = 'text'): string {
  let v = value.replace(CONTROL, '').replace(INVISIBLE, '');
  if (kind !== 'multiline') v = v.replace(/[\r\n\t]+/g, ' ');
  switch (kind) {
    case 'text':
    case 'search':
    case 'multiline':
      return v.replace(TAG_START, '');
    case 'name':
      // Names keep letters (any script), digits, spaces and . , ' & ( ) - /
      return v.replace(/[<>{}[\]`$\\^*=|~;"]/g, '').replace(/^\s+/, '');
    case 'code':
      return v.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    case 'email':
      return v.toLowerCase().replace(/[^a-z0-9._%+@-]/g, '');
    case 'phone':
      return v.replace(/[^0-9+()\- ]/g, '');
    case 'url':
      return v.replace(/[\s<>"'`{}|\\^]/g, '');
    case 'domains':
      return v.toLowerCase().replace(/[^a-z0-9.@,;\s-]/g, '');
    case 'number':
      return v.replace(/[^0-9]/g, '');
  }
}

export function wordCount(value: string): number {
  const t = value.trim();
  return t ? t.split(/\s+/).length : 0;
}
