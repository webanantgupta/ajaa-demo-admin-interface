/** Product and company details shown in headers and footers. */
export const BRAND = {
  name: 'AJAA Realty Solutions',
  product: 'Admin',
  company: 'AJAA Realty Solutions',
  tagline: 'Securing Dreams. Creating Value.',
  supportEmail: 'Ajaarealtysolutions@gmail.com',
  /** The public website (VITE_WEBSITE_URL). */
  website: (import.meta.env.VITE_WEBSITE_URL || 'http://localhost:5173').replace(/\/+$/, ''),
} as const;

/** Public policy pages, in the order the footer and the policy tabs list them. */
export const POLICY_LINKS = [
  { to: '/terms', label: 'Terms & Conditions', short: 'Terms of Use' },
  { to: '/privacy', label: 'Privacy Policy', short: 'Privacy Policy' },
  { to: '/cookie-policy', label: 'Cookie Policy', short: 'Cookie Policy' },
  { to: '/security-policy', label: 'Security Policy', short: 'Security Policy' },
] as const;
