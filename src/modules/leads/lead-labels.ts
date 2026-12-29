import type { PillTone } from '@/components/data/status-pill';
import type { LeadStatus, TransferStatus } from '@/lib/types';

/** The sales pipeline (same order as the API's LEAD_STATUSES). */
export const LEAD_STATUSES: { key: LeadStatus; label: string; tone: PillTone }[] = [
  { key: 'new', label: 'New', tone: 'blue' },
  { key: 'contacted', label: 'Contacted', tone: 'orange' },
  { key: 'qualified', label: 'Qualified', tone: 'purple' },
  { key: 'site_visit_scheduled', label: 'Site visit scheduled', tone: 'amber' },
  { key: 'negotiation', label: 'Negotiation', tone: 'purple' },
  { key: 'won', label: 'Booked (won)', tone: 'green' },
  { key: 'lost', label: 'Lost', tone: 'grey' },
  { key: 'spam', label: 'Spam', tone: 'red' },
];

export const statusInfo = (s: LeadStatus) => LEAD_STATUSES.find((x) => x.key === s) ?? LEAD_STATUSES[0]!;

export const CAREER_TOPIC = 'career';

/** Transfer to the CRM; `none` is a lead that was never sent. */
export const TRANSFER_STATUS: Record<'none' | TransferStatus, { label: string; tone: PillTone }> = {
  none: { label: 'Not sent', tone: 'grey' },
  queued: { label: 'Waiting', tone: 'amber' },
  sent: { label: 'Sent', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
  rejected: { label: 'Refused', tone: 'red' },
};

const TOPICS: Record<string, string> = { enquiry: 'Property enquiry', callback: 'Callback request', chatbot: 'Chatbot enquiry' };
export const topicLabel = (t: string) => TOPICS[t] ?? t.replace(/[_-]/g, ' ');

/** Same keys as the API's ENQUIRY_SOURCES (backend/src/modules/leads/rules/forms.ts). */
const SOURCES: Record<string, string> = {
  'enquiry-popup': 'Enquiry pop-up',
  'property-enquiry': 'Property: Enquire button',
  'property-page': 'Property page form',
  'contact-page': 'Contact page',
  consultation: 'Consultation booking',
  chatbot: 'Website chatbot',
};
export const sourceLabel = (s: string) => SOURCES[s] ?? s.replace(/[_-]/g, ' ');

export const leadTitle = (l: { name: string | null; phone: string | null; email: string | null }) =>
  l.name || l.phone || l.email || 'Unnamed visitor';
