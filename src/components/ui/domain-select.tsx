import { COMPANY_EMAIL_DOMAIN, COMPANY_EMAIL_DOMAINS, type CompanyEmailDomain } from '@/lib/auth-constants';
import { Select } from './select';

interface DomainSelectProps {
  value: CompanyEmailDomain;
  onChange: (domain: CompanyEmailDomain) => void;
  disabled?: boolean;
}

/** `@ <domain ▾>` picker, used as a Field suffix next to a username input. */
export function DomainSelect({ value, onChange, disabled }: DomainSelectProps) {
  return (
    <span className="-mr-3 flex h-full items-center gap-0.5">
      <span aria-hidden>@</span>
      <Select
        variant="inline"
        aria-label="Email domain"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as CompanyEmailDomain)}
      >
        {COMPANY_EMAIL_DOMAINS.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </Select>
    </span>
  );
}

/** Returns `value` if it is an allowed domain, otherwise the default one. */
export function toCompanyDomain(value: string | null | undefined): CompanyEmailDomain {
  return value && COMPANY_EMAIL_DOMAINS.includes(value) ? value : COMPANY_EMAIL_DOMAIN;
}
