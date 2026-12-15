export const FIELD_TYPES = {
  short_text: 'Short text',
  long_text: 'Long text',
  email: 'Email',
  phone: 'Phone',
  number: 'Number',
  dropdown: 'Dropdown',
  radio: 'Radio buttons',
  checkbox_group: 'Checkboxes',
  carousel: 'Option carousel',
  date: 'Date',
} as const;
export type FieldType = keyof typeof FIELD_TYPES;
export const PATTERNS = { letters: 'Letters only', alphanumeric: 'Letters and numbers', digits: 'Digits only', pincode: 'Indian PIN code' } as const;
export const ACTIONS = { answer: 'Show an answer', menu: 'Show more options', properties: 'Show properties', link: 'Open a link', callback: 'Request a call back' } as const;
export const SYSTEM_KEYS = ['name', 'phone', 'location', 'budget'];
export const MAX_DEPTH = 4;
export const MESSAGES = {
  welcome: 'Welcome message',
  formIntro: 'Form heading',
  consent: 'Consent text (the words “Privacy Policy” become a link)',
  success: 'After the form is sent',
  noResults: 'No property found',
  alternatives: 'No exact match',
  menuPrompt: 'Above the question buttons',
  supportConfirm: 'Call back registered',
  alreadyRequested: 'Call back already registered',
} as const;

export interface ChatField {
  key: string;
  label: string;
  type: FieldType;
  placeholder: string;
  help: string;
  required: boolean;
  enabled: boolean;
  options: string[];
  validation: { minLength: number | null; maxLength: number | null; min: number | null; max: number | null; pattern: keyof typeof PATTERNS | null };
  errorMessage: string;
}
export interface Budget {
  id: string;
  label: string;
  min: number;
  max: number | null;
}
export interface FlowNode {
  id: string;
  parentId: string | null;
  label: string;
  answer: string;
  action: keyof typeof ACTIONS | null;
  url: string;
  enabled: boolean;
}
export interface Content {
  messages: Record<keyof typeof MESSAGES, string>;
  settings: { budgetMultiple: boolean; locationMultiple?: boolean; reminderMinutes: number };
  fields: ChatField[];
  locations: string[];
  budgets: Budget[];
  nodes: FlowNode[];
}
export interface Draft {
  revision: number;
  content: Content;
  localities: { value: string; label: string }[];
  problems: string[];
  published: { version: number; publishedAt: string; publishedBy: { fullName: string } | null; changed: boolean } | null;
}

export const newId = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
