/** Response shapes from the API (backend/src). */

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  errors?: Record<string, string[]>;
  requestId?: string;
  instance?: string;
}

export type PermissionKey =
  | 'leads.read'
  | 'leads.update'
  | 'leads.assign'
  | 'leads.export'
  | 'leads.delete'
  | 'users.read'
  | 'users.manage'
  | 'audit.read'
  | 'crashes.delete'
  | 'content.read'
  | 'content.write'
  | 'content.publish'
  | 'media.manage'
  | 'settings.manage'
  | 'analytics.read'
  | 'campaigns.read'
  | 'campaigns.manage'
  | 'callbacks.read'
  | 'callbacks.update'
  | 'chatbot.manage'
  | 'automation.manage';
export type PermissionScope = 'all' | 'own';

export interface MeResponse {
  user: { id: string; email: string; fullName: string };
  roles: { key: string; name: string }[];
  permissions: Partial<Record<PermissionKey, PermissionScope>>;
  csrfToken: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PersonRef {
  id: string;
  fullName: string;
  email: string;
}

export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'site_visit_scheduled' | 'negotiation' | 'won' | 'lost' | 'spam';

export type TransferStatus = 'queued' | 'sent' | 'failed' | 'rejected';

/** Result of sending a lead to the CRM (Automation → CRM transfer). */
export interface LeadTransfer {
  status: TransferStatus;
  attempts: number;
  error: string | null;
  requestId: string | null;
  sentAt: string | null;
  updatedAt: string;
}

/** GET /automation/crm. The access token and signing secret are never sent to the browser. */
export interface CrmConnection {
  name: string;
  allowedHosts: string[];
  connected: true;
  url: string;
  hasSecret: boolean;
  tokenExpiresOn: string | null;
  enabled: boolean;
  autoDaily: boolean;
  /** HH:MM, India time. */
  dailyTime: string;
  nextRunOn: string | null;
  sendFrom: string;
  defaultProject: string;
  defaultSource: string;
  health: { ok: boolean | null; message: string | null; checkedAt: string | null };
  running: boolean;
  lastRun: { at: string; sent: number; failed: number } | null;
  counts: { pending: number; older: number } & Record<TransferStatus, number>;
}
export type CrmView = CrmConnection | { name: string; allowedHosts: string[]; connected: false };

export interface Lead {
  id: string;
  number: number;
  displayNumber: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  requirement: string | null;
  interests: string[];
  projectSlug: string | null;
  projectName: string | null;
  projectId: string | null;
  formData: Record<string, unknown> | null;
  topic: string;
  message: string | null;
  source: string;
  status: LeadStatus;
  ownerId: string | null;
  owner: PersonRef | null;
  tags: string[];
  pageUrl: string | null;
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
  gclid: string | null;
  gbraid: string | null;
  wbraid: string | null;
  consentAt: string | null;
  userAgent: string | null;
  /** Chatbot leads: CMS locality slug and chosen budget range labels. */
  chatLocation: string | null;
  chatBudgets: string[];
  /** Null: never sent to the CRM. */
  transfer: LeadTransfer | null;
  submissions: number;
  lastSubmittedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadList extends Paginated<Lead> {
  counts: Record<'all' | LeadStatus, number>;
  /** Sales leads, split by whether they are about a project. */
  categories: { sales: number; project: number; other: number };
  facets: { transfer: { value: TransferStatus; count: number }[]; location: { value: string; label: string; count: number }[]; budget: { value: string; count: number }[]; source: { value: string; count: number }[]; topic: { value: string; count: number }[]; project: { value: string; label: string; count: number }[] };
}

export interface LeadNote {
  id: string;
  body: string;
  createdAt: string;
  author: PersonRef;
}

export interface LeadActivity {
  id: string;
  type: string;
  data: Record<string, unknown> | null;
  createdAt: string;
  actor: PersonRef | null;
}

export interface LeadDetail extends Lead {
  callbacks: { id: string; status: CallbackStatus; requestedAt: string; assignedAt: string | null; completedAt: string | null; note: string | null; assignee: PersonRef | null }[];
  notes: LeadNote[];
  activities: LeadActivity[];
}

export interface LeadSummary {
  totals: { total: number; today: number; week: number; month: number; unhandled: number };
  byStatus: Record<LeadStatus, number>;
  bySource: { value: string; count: number }[];
  byTopic: { value: string; count: number }[];
  series: { date: string; count: number }[];
  recent: Lead[];
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  employeeCode: string | null;
  jobTitle: string | null;
  phone: string | null;
  status: 'active' | 'disabled';
  roles: string[];
  lastLoginAt: string | null;
  createdAt: string;
}

export interface RoleInfo {
  key: string;
  name: string;
  description: string;
}

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  ip: string | null;
  createdAt: string;
  actor: PersonRef | null;
}

/* ---------- CMS ---------- */

interface FieldBase {
  key: string;
  label: string;
  hint?: string;
  required?: boolean;
  readonly?: boolean;
}
export type FieldSpec =
  | (FieldBase & { kind: 'text' | 'textarea' | 'url' | 'date'; max?: number })
  | (FieldBase & { kind: 'number'; min?: number; max?: number; step?: number })
  | (FieldBase & { kind: 'boolean' })
  | (FieldBase & { kind: 'select'; options: { value: string; label: string; parent?: string }[] })
  | (FieldBase & { kind: 'icon' | 'image' | 'file' | 'cell' | 'blocks' | 'rich' | 'article' })
  | (FieldBase & { kind: 'entryRef'; refType: string })
  | (FieldBase & { kind: 'entryRefs'; refType: string; minItems?: number; maxItems?: number })
  | (FieldBase & { kind: 'stringList'; itemLabel: string; max?: number; minItems?: number; maxItems?: number; multiline?: boolean })
  | (FieldBase & { kind: 'list'; itemLabel: string; fields: FieldSpec[]; minItems?: number; maxItems?: number; titleKey?: string })
  | (FieldBase & { kind: 'object'; fields: FieldSpec[] });

export interface ContentType {
  key: string;
  label: string;
  plural: string;
  group: string;
  description: string;
  kind: 'collection' | 'fixed' | 'singleton';
  titleField: string;
  slugKey?: string;
  url?: string;
  fields: FieldSpec[];
  empty: Record<string, unknown>;
}

export type EntryStatus = 'draft' | 'in_review' | 'published' | 'archived';

export interface EntrySummary {
  id: string;
  type: string;
  slug: string;
  title: string;
  status: EntryStatus;
  hasUnpublishedChanges: boolean;
  isLive: boolean;
  publishedAt: string | null;
  scheduledAt: string | null;
  sortOrder: number;
  version: number;
  url: string | null;
  createdBy: PersonRef | null;
  updatedBy: PersonRef | null;
  createdAt: string;
  updatedAt: string;
}

export interface EntryDetail extends EntrySummary {
  content: Record<string, unknown>;
  publishedContent: Record<string, unknown> | null;
  typeDef: ContentType;
}

export interface EntryList extends Paginated<EntrySummary> {
  counts: { all: number; draft: number; in_review: number; published: number; archived: number; changed: number; scheduled: number };
}

export interface Revision {
  id: string;
  version: number;
  action: string;
  title: string;
  slug: string;
  note: string | null;
  createdAt: string;
  author: PersonRef | null;
  content: Record<string, unknown>;
}

export interface TypeOverview {
  type: string;
  label: string;
  group: string;
  kind: ContentType['kind'];
  description: string;
  published: number;
  draft: number;
  inReview: number;
  changed: number;
}

export interface MediaAsset {
  id: string;
  url: string;
  fileName: string;
  mimeType: string;
  kind: 'image' | 'document';
  sizeBytes: number;
  width: number | null;
  height: number | null;
  alt: string;
  title: string | null;
  folder: string;
  variants: { width: number; url: string }[];
  createdAt: string;
  uploadedBy: PersonRef | null;
  usage?: { id: string; type: string; slug: string; title: string }[];
}

export interface MediaList extends Paginated<MediaAsset> {
  counts: { all: number; image: number; document: number; missingAlt: number };
  folders: { value: string; count: number }[];
  usage: { usedBytes: number; quotaBytes: number };
}

export interface ImageValue {
  id: string;
  url: string;
  alt: string;
}

export interface Deploy {
  id: string;
  number: number;
  status: 'queued' | 'triggered' | 'building' | 'succeeded' | 'failed' | 'skipped';
  reason: string;
  changes: { type: string; slug: string; title: string; action: string }[];
  /** Current step while building, or how it ended. */
  detail: string | null;
  progress: number | null;
  requestedAt: string;
  triggeredAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  triggeredBy: PersonRef | null;
}

/** GET /publishing/status */
export interface BuildStatus {
  /** Server time, so countdowns do not depend on this computer's clock. */
  now: string;
  hookConfigured: boolean;
  /** How long a publish waits for more changes before the build starts. */
  waitSeconds: number;
  averageSeconds: number;
  /** Content published up to this moment is on the website. */
  liveSince: string | null;
  active: Deploy[];
  last: Deploy | null;
}

/* ---------- Account security ---------- */

export interface FacetedPage<T> extends Paginated<T> {
  counts: Record<string, number>;
  facets: Record<string, Record<string, number>>;
}

export interface SessionSummary {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  current: boolean;
}

export interface LoginHistoryEntry {
  id: string;
  event: string;
  ipAddress: string | null;
  userAgent: string | null;
  occurredAt: string;
}

export interface SignInActivityEntry extends LoginHistoryEntry {
  usernameAttempted: string;
  employee: { id: string; fullName: string; email: string; employeeCode: string } | null;
}

export type CallbackStatus = 'pending' | 'assigned' | 'in_progress' | 'completed' | 'not_reachable';

export interface CallbackItem {
  id: string;
  status: CallbackStatus;
  requestedAt: string;
  assignedAt: string | null;
  completedAt: string | null;
  note: string | null;
  pageUrl: string | null;
  assignee: PersonRef | null;
  lead: { id: string; displayNumber: string; name: string | null; phone: string | null; email: string | null; location: string | null; budgets: string[] };
  reminder?: boolean;
}
