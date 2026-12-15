import type { FieldKind } from '@/lib/sanitize';

/**
 * Per-screen field rules: the longest value the API accepts and the kind of text each field
 * holds. `<Input rule={…}>` / `<Textarea rule={…}>` cap the length, show a live count and
 * sanitise what is typed or pasted. Keep `max` equal to the API's zod schema.
 */
export interface FieldRule {
  max: number;
  kind: FieldKind;
  /** Show the live count only once this share of `max` is used (default 0: always). */
  countFrom?: number;
  words?: boolean;
}

export function defineRules<T extends Record<string, FieldRule>>(rules: T): T {
  return rules;
}

export const USER_RULES = defineRules({
  email: { max: 254, kind: 'email', countFrom: 0.8 },
  fullName: { max: 120, kind: 'name', countFrom: 0.8 },
  jobTitle: { max: 80, kind: 'text', countFrom: 0.8 },
  employeeCode: { max: 40, kind: 'code', countFrom: 0.8 },
  phone: { max: 20, kind: 'phone' },
  message: { max: 1000, kind: 'multiline', countFrom: 0.5 },
});

export const CRM_RULES = defineRules({
  url: { max: 300, kind: 'url', countFrom: 0.8 },
  text: { max: 80, kind: 'text', countFrom: 0.8 },
});

export const LEAD_RULES = defineRules({
  note: { max: 4000, kind: 'multiline', countFrom: 0.5 },
  tag: { max: 30, kind: 'text' },
});
