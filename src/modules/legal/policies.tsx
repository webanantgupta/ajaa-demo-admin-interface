import { AUTH_LIMITS } from '@/lib/auth-server-limits';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { BRAND } from '@/lib/brand';

export interface PolicySection {
  id: string;
  title: string;
  body: ReactNode;
}

export interface Policy {
  path: string;
  title: string;
  summary: string;
  updated: string;
  intro: ReactNode;
  sections: PolicySection[];
}

const APP = `${BRAND.name} ${BRAND.product}`;
const UPDATED = '12 December 2026';
const minutes = (s: number) => Math.round(s / 60);

const contact = (lead: string): PolicySection => ({
  id: 'contact',
  title: 'Contact Us',
  body: (
    <>
      <p>{lead}</p>
      <a className="policy-contact" href={`mailto:${BRAND.supportEmail}`}>
        {BRAND.supportEmail}
      </a>
    </>
  ),
});

const A = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to}>{children}</Link>
);

export const TERMS: Policy = {
  path: '/terms',
  title: 'Terms & Conditions',
  summary: `The terms that govern your access to and use of ${APP}.`,
  updated: UPDATED,
  intro: (
    <p>
      These Terms &amp; Conditions (“Terms”) govern your access to and use of {APP} (“the Service”),
      the administration console for the {BRAND.name} website and its enquiries, provided by {BRAND.company} (“we”, “our” or “us”).
      By signing in to or using the Service, you agree to be bound by these Terms.
    </p>
  ),
  sections: [
    {
      id: 'acceptance',
      title: 'Acceptance of Terms',
      body: (
        <p>
          By signing in, you confirm that you are an authorised employee or contractor of{' '}
          {BRAND.company} and that you accept these Terms and our{' '}
          <A to="/privacy">Privacy Policy</A>. If you do not agree, you must not use the Service.
        </p>
      ),
    },
    {
      id: 'eligibility',
      title: 'Eligibility & Accounts',
      body: (
        <ul>
          <li>
            Accounts are created by an administrator for company business only; there is no
            self-registration.
          </li>
          <li>
            You sign in with your company email address and a one-time code sent to it. Never share
            a code with anyone — {BRAND.company} staff will never ask for it.
          </li>
          <li>
            You are responsible for activity under your account and must keep access to your company
            mailbox secure.
          </li>
          <li>What you can see and do depends on the roles and permissions assigned to you.</li>
          <li>
            Tell your administrator immediately if you suspect unauthorised use of your account.
          </li>
        </ul>
      ),
    },
    {
      id: 'acceptable-use',
      title: 'Acceptable Use',
      body: (
        <ul>
          <li>
            Use the Service only for authorised work: managing website content, media and enquiries.
          </li>
          <li>
            Record accurate information. Do not submit false or misleading information.
          </li>
          <li>Do not try to access data, content or functions you have not been granted.</li>
          <li>
            Do not probe, disrupt, overload, scrape or reverse-engineer the Service, or bypass its
            security controls.
          </li>
          <li>
            Do not upload malicious code, or confidential data that does not belong in the Service.
          </li>
        </ul>
      ),
    },
    {
      id: 'integrations',
      title: 'Connected Services',
      body: (
        <p>
          The Service publishes content to the website and stores files in our object storage
          and content-delivery network. Website enquiries arrive from the public enquiry forms.
        </p>
      ),
    },
    {
      id: 'data-privacy',
      title: 'Data & Privacy',
      body: (
        <p>
          Your use of the Service is also governed by our <A to="/privacy">Privacy Policy</A>, which
          explains what personal data we process — such as your work email, sign-in history and
          activity — and why.
        </p>
      ),
    },
    {
      id: 'monitoring',
      title: 'Monitoring & Audit',
      body: (
        <p>
          Sign-ins, sessions and changes to records are logged for security and audit purposes. Logs
          may be reviewed by authorised administrators and used to investigate misuse.
        </p>
      ),
    },
    {
      id: 'intellectual-property',
      title: 'Intellectual Property & Confidentiality',
      body: (
        <p>
          The Service, its software and all content and enquiry data in it belong to {BRAND.company} or
          its clients and are confidential. Do not copy, export or share them outside the company
          except as your role and company policy allow.
        </p>
      ),
    },
    {
      id: 'suspension',
      title: 'Suspension & Termination',
      body: (
        <p>
          We may suspend or deactivate an account, or end active sessions, at any time — for example
          when employment ends, a role changes, or these Terms are breached.
        </p>
      ),
    },
    {
      id: 'liability',
      title: 'Disclaimer & Limitation of Liability',
      body: (
        <p>
          The Service is provided “as is” for internal use. To the extent permitted by law,{' '}
          {BRAND.company} is not liable for indirect or consequential loss arising from its use or
          from temporary unavailability.
        </p>
      ),
    },
    {
      id: 'changes',
      title: 'Changes to These Terms',
      body: (
        <p>
          We may revise these Terms from time to time; the date at the top shows the latest version.
          Continuing to use the Service after a change means you accept the updated Terms.
        </p>
      ),
    },
    {
      id: 'law',
      title: 'Governing Law',
      body: <p>These Terms are governed by the laws of India.</p>,
    },
    contact('If you have any questions about these Terms, contact us at:'),
  ],
};

export const PRIVACY: Policy = {
  path: '/privacy',
  title: 'Privacy Policy',
  summary: `What personal data ${APP} processes, why, and how it is protected.`,
  updated: UPDATED,
  intro: (
    <p>
      {BRAND.company} (“we”, “our” or “us”) respects your privacy. This Privacy Policy explains what
      information {APP} collects about employees who use it, how we use it, and the choices you
      have.
    </p>
  ),
  sections: [
    {
      id: 'data-we-collect',
      title: 'Information We Collect',
      body: (
        <ul>
          <li>
            <strong>Account details</strong> — name, company email address, employee code, job
            title and assigned roles, entered by an administrator.
          </li>
          <li>
            <strong>Work records</strong> — content you edit and publish, notes and status changes on enquiries you handle.
          </li>
          <li>
            <strong>Sign-in and security data</strong> — sign-in attempts and outcomes, IP address,
            browser (user agent), session start and end times.
          </li>
          <li>
            <strong>Website enquiries</strong> — the names, contact details and messages visitors
            send through the website, which you handle as part of your work.
          </li>
          <li>
            <strong>Preferences</strong> — your light/dark theme, stored in your browser only.
          </li>
        </ul>
      ),
    },
    {
      id: 'how-we-use',
      title: 'How We Use Your Information',
      body: (
        <ul>
          <li>To create your account and sign you in with one-time codes.</li>
          <li>To show you the content, enquiries and dashboards your role allows.</li>
          <li>
            To protect accounts: rate limits, detecting suspicious sign-ins, and audit trails.
          </li>
          <li>To send service emails: sign-in codes, onboarding links and alerts about new enquiries.</li>
        </ul>
      ),
    },
    {
      id: 'legal-basis',
      title: 'Why We Are Allowed To',
      body: (
        <p>
          We process this information because it is necessary for your work with {BRAND.company} and
          for our legitimate interest in running and securing our internal systems, in line with
          applicable Indian law, including the Digital Personal Data Protection Act, 2023.
        </p>
      ),
    },
    {
      id: 'sharing',
      title: 'Sharing',
      body: (
        <>
          <p>We do not sell your data or use it for advertising. It is shared only with:</p>
          <ul>
            <li>People inside the company whose role permits them to see it.</li>
            <li>
              Service providers that run the Service for us — hosting, database and email delivery —
              under confidentiality obligations and only to provide the Service.
            </li>
            <li>Authorities, where the law requires it.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'retention',
      title: 'Retention',
      body: (
        <ul>
          <li>
            Account and work records are kept while you work with us and as long as needed for
            business and legal records afterwards.
          </li>
          <li>
            Sign-in codes expire after {minutes(AUTH_LIMITS.otpTtlSeconds)} minutes and are stored
            only as a one-way hash.
          </li>
          <li>
            Sign-in history and audit logs are kept for security investigations and are not edited
            after they are written.
          </li>
        </ul>
      ),
    },
    {
      id: 'security',
      title: 'Security',
      body: (
        <p>
          We protect your information with encrypted connections, short-lived sessions, role-based
          access and audit logging. See our <A to="/security-policy">Security Policy</A> for
          details.
        </p>
      ),
    },
    {
      id: 'cookies',
      title: 'Cookies',
      body: (
        <p>
          We use one strictly necessary cookie to keep you signed in, and no tracking or advertising
          cookies. See our <A to="/cookie-policy">Cookie Policy</A>.
        </p>
      ),
    },
    {
      id: 'your-rights',
      title: 'Your Rights',
      body: (
        <ul>
          <li>Ask to see the personal data we hold about you, or to correct it.</li>
          <li>Sign out at any time from the account menu; sessions also end on their own.</li>
          <li>Raise a privacy concern or grievance with us at the address below.</li>
        </ul>
      ),
    },
    {
      id: 'changes',
      title: 'Changes to This Policy',
      body: (
        <p>
          We may update this policy; the date at the top shows the latest version, and significant
          changes will be announced inside the Service.
        </p>
      ),
    },
    contact('For privacy questions, requests or grievances, contact us at:'),
  ],
};

export const COOKIES: Policy = {
  path: '/cookie-policy',
  title: 'Cookie Policy',
  summary: `How ${APP} uses cookies and browser storage.`,
  updated: UPDATED,
  intro: (
    <p>
      This Cookie Policy explains how {APP} uses cookies and similar browser storage. Read it with
      our <A to="/privacy">Privacy Policy</A>.
    </p>
  ),
  sections: [
    {
      id: 'what-are-cookies',
      title: 'What Are Cookies?',
      body: (
        <p>
          Cookies are small text files a website stores in your browser so it can recognise you on
          the next request — for example, to keep you signed in.
        </p>
      ),
    },
    {
      id: 'what-we-use',
      title: 'What We Use',
      body: (
        <ul>
          <li>
            <strong>Session cookie (strictly necessary)</strong> — keeps you signed in. It is
            HTTP-only (scripts cannot read it), sent only over HTTPS, limited to this site, and
            expires after {minutes(AUTH_LIMITS.sessionIdleSeconds)} minutes of inactivity or{' '}
            {Math.round(AUTH_LIMITS.sessionAbsoluteTimeoutSeconds / 3600)} hours at most.
          </li>
          <li>
            <strong>Theme preference (browser storage)</strong> — remembers light or dark mode on
            your device. It never leaves your browser.
          </li>
        </ul>
      ),
    },
    {
      id: 'what-we-dont',
      title: 'What We Don’t Use',
      body: (
        <p>
          No analytics, advertising, social-media or third-party tracking cookies are used, so there
          is nothing to opt in to.
        </p>
      ),
    },
    {
      id: 'managing',
      title: 'Managing Cookies',
      body: (
        <p>
          You can delete or block cookies in your browser settings. Blocking the session cookie
          stops you from signing in; clearing it signs you out.
        </p>
      ),
    },
    {
      id: 'changes',
      title: 'Changes to This Policy',
      body: <p>If we change what we store, we will update this page and its date.</p>,
    },
    contact('If you have questions about cookies, contact us at:'),
  ],
};

export const SECURITY: Policy = {
  path: '/security-policy',
  title: 'Security Policy',
  summary: `How ${APP} keeps your data safe, and what we ask of every user.`,
  updated: UPDATED,
  intro: (
    <p>
      Protecting company and employee data is a core priority. This policy describes the measures
      that protect {APP} and the practices we expect from everyone who uses it.
    </p>
  ),
  sections: [
    {
      id: 'authentication',
      title: 'Sign-in & Sessions',
      body: (
        <ul>
          <li>
            No passwords: you sign in with a {AUTH_LIMITS.otpLength}-digit code emailed to your
            company address, valid for {minutes(AUTH_LIMITS.otpTtlSeconds)} minutes and for one use
            only.
          </li>
          <li>
            A code allows {AUTH_LIMITS.otpMaxAttempts} attempts; requests and wrong guesses are
            rate-limited per address and per network.
          </li>
          <li>Codes are stored only as a keyed hash, never in plain text.</li>
          <li>
            Sessions end after {minutes(AUTH_LIMITS.sessionIdleSeconds)} minutes of
            inactivity and are renewed regularly; you can end any session from{' '}
            <strong>My sessions</strong>.
          </li>
        </ul>
      ),
    },
    {
      id: 'data-protection',
      title: 'Data Protection',
      body: (
        <ul>
          <li>All traffic uses HTTPS/TLS; the session cookie is HTTP-only and HTTPS-only.</li>
          <li>Access is deny-by-default and granted through roles and permissions.</li>
          <li>
            Forms are protected against cross-site request forgery, and all input is validated on
            the server.
          </li>
        </ul>
      ),
    },
    {
      id: 'monitoring',
      title: 'Monitoring & Audit',
      body: (
        <p>
          Sign-ins, failed attempts, lockouts and changes to records are written to append-only
          logs, so suspicious activity can be detected and investigated.
        </p>
      ),
    },
    {
      id: 'responsibilities',
      title: 'Your Responsibilities',
      body: (
        <ul>
          <li>
            Never share a sign-in code or sign-in link — nobody from {BRAND.company} will ask for
            one.
          </li>
          <li>Keep your company mailbox secure; it is the key to your account.</li>
          <li>
            Sign out on shared devices and review <strong>My sessions</strong> regularly.
          </li>
          <li>Report anything suspicious to your administrator or to us straight away.</li>
        </ul>
      ),
    },
    {
      id: 'incident-response',
      title: 'Incident Response',
      body: (
        <p>
          If a security incident occurs, we contain and investigate it, fix the cause, end affected
          sessions, and notify affected people and authorities where the law requires.
        </p>
      ),
    },
    {
      id: 'disclosure',
      title: 'Reporting a Vulnerability',
      body: (
        <p>
          If you find a security weakness, report it to us privately at the address below and do not
          test it further or share it. We will acknowledge and investigate every report.
        </p>
      ),
    },
    contact('To report a security concern, contact us at:'),
  ],
};

export const POLICIES = [TERMS, PRIVACY, COOKIES, SECURITY] as const;
