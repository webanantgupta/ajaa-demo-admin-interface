import {
  Award,
  BarChart3,
  BookOpen,
  PhoneCall,
  Briefcase,
  Bug,
  Building2,
  ClipboardList,
  FileQuestion,
  FileText,
  Handshake,
  History,
  House,
  Image,
  Inbox,
  Info,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Phone,
  Quote,
  Rocket,
  ScrollText,
  SearchCheck,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  Video,
  Waypoints,
  Wrench,
  Webhook,
  type LucideIcon,
} from 'lucide-react';
import type { MeResponse, PermissionKey } from '@/lib/types';
import { hasPermission } from '@/stores/session-store';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Shown only when the admin holds this permission. Never gate on role names. */
  permission?: PermissionKey;
  group: NavGroup;
}

export type NavGroup = 'Overview' | 'Sales' | 'Automation' | 'Properties' | 'Pages' | 'Company' | 'Website' | 'Administration' | 'Help';
export const NAV_GROUPS: NavGroup[] = ['Overview', 'Sales', 'Automation', 'Properties', 'Pages', 'Company', 'Website', 'Administration', 'Help'];

/**
 * Navigation registry: one entry per content type an editor looks for (the API's
 * src/modules/cms/types/definitions.ts). Nothing is listed before it exists.
 */
export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', group: 'Overview', label: 'Dashboard', icon: LayoutDashboard, permission: 'leads.read' },
  { to: '/dashboards', group: 'Overview', label: 'My dashboards', icon: LayoutGrid },
  { to: '/analytics', group: 'Overview', label: 'Website analytics', icon: BarChart3, permission: 'analytics.read' },
  { to: '/leads', group: 'Sales', label: 'Leads', icon: Inbox, permission: 'leads.read' },
  { to: '/career-leads', group: 'Sales', label: 'Career leads', icon: Briefcase, permission: 'leads.read' },
  { to: '/callbacks', group: 'Sales', label: 'Call-back requests', icon: PhoneCall, permission: 'callbacks.read' },
  { to: '/campaigns', group: 'Sales', label: 'Campaigns', icon: Megaphone, permission: 'campaigns.read' },
  { to: '/automation/crm', group: 'Automation', label: 'CRM transfer', icon: Webhook, permission: 'automation.manage' },
  { to: '/content/project', group: 'Properties', label: 'Properties', icon: Building2, permission: 'content.read' },
  { to: '/content/locality', group: 'Properties', label: 'Localities', icon: MapPin, permission: 'content.read' },
  { to: '/content/city', group: 'Properties', label: 'Cities', icon: MapIcon, permission: 'content.read' },
  { to: '/content/developer', group: 'Properties', label: 'Developers', icon: Handshake, permission: 'content.read' },
  { to: '/content/amenity', group: 'Properties', label: 'Amenities', icon: Sparkles, permission: 'content.read' },
  { to: '/content/listing_settings', group: 'Properties', label: 'Types, budgets & goals', icon: SlidersHorizontal, permission: 'content.read' },
  { to: '/content/property_page', group: 'Properties', label: 'Property page text', icon: FileText, permission: 'content.read' },
  { to: '/content/home_page', group: 'Pages', label: 'Home', icon: House, permission: 'content.read' },
  { to: '/content/properties_page', group: 'Pages', label: 'Properties', icon: List, permission: 'content.read' },
  { to: '/content/services_page', group: 'Pages', label: 'Services', icon: Briefcase, permission: 'content.read' },
  { to: '/content/about_page', group: 'Pages', label: 'About', icon: Info, permission: 'content.read' },
  { to: '/content/contact_page', group: 'Pages', label: 'Contact', icon: Phone, permission: 'content.read' },
  { to: '/content/privacy_page', group: 'Pages', label: 'Privacy Policy', icon: ShieldCheck, permission: 'content.read' },
  { to: '/content/terms_page', group: 'Pages', label: 'Terms & Conditions', icon: ScrollText, permission: 'content.read' },
  { to: '/content/not_found_page', group: 'Pages', label: '404 page', icon: FileQuestion, permission: 'content.read' },
  { to: '/content/service', group: 'Company', label: 'Services', icon: Wrench, permission: 'content.read' },
  { to: '/content/strengths', group: 'Company', label: 'Why us & process', icon: Award, permission: 'content.read' },
  { to: '/content/tour', group: 'Company', label: 'Video tours', icon: Video, permission: 'content.read' },
  { to: '/content/testimonial', group: 'Company', label: 'Testimonials', icon: Quote, permission: 'content.read' },
  { to: '/content', group: 'Website', label: 'All content', icon: FileText, permission: 'content.read' },
  { to: '/content/site_settings', group: 'Website', label: 'Site settings', icon: Settings, permission: 'content.read' },
  { to: '/content/form_copy', group: 'Website', label: 'Enquiry forms & footer', icon: ClipboardList, permission: 'content.read' },
  { to: '/seo', group: 'Website', label: 'SEO health', icon: SearchCheck, permission: 'content.read' },
  { to: '/content/redirects', group: 'Website', label: 'Redirects', icon: Waypoints, permission: 'content.read' },
  { to: '/content/history', group: 'Website', label: 'Recent changes', icon: History, permission: 'content.read' },
  { to: '/media', group: 'Website', label: 'Media library', icon: Image, permission: 'media.manage' },
  { to: '/publishing', group: 'Website', label: 'Publishing', icon: Rocket, permission: 'content.read' },
  { to: '/users', group: 'Administration', label: 'Users', icon: Users, permission: 'users.read' },
  { to: '/roles', group: 'Administration', label: 'Roles & permissions', icon: KeyRound, permission: 'users.read' },
  { to: '/security/sign-in-activity', group: 'Administration', label: 'Sign-in activity', icon: ShieldCheck, permission: 'audit.read' },
  { to: '/crash-reports', group: 'Administration', label: 'Crash reports', icon: Bug, permission: 'audit.read' },
  { to: '/audit-log', group: 'Administration', label: 'Audit log', icon: ScrollText, permission: 'audit.read' },
  // Everyone signed in may read the manual.
  { to: '/manual', group: 'Help', label: 'User manual', icon: BookOpen },
];

export function visibleNavItems(me: MeResponse | null): NavItem[] {
  return NAV_ITEMS.filter((i) => !i.permission || hasPermission(me, i.permission));
}
