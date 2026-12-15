import { describe, expect, it } from 'vitest';
import { AUTH_LIMITS, AUTH_MESSAGES, emailDomainSchema, otpSchema, signInDomainSchema, usernameSchema } from './auth-constants';

describe('usernameSchema', () => {
  it('accepts and normalises a company username', () => {
    expect(usernameSchema.parse('  Asha.Rao ')).toBe('asha.rao');
    expect(usernameSchema.parse('a')).toBe('a');
    expect(usernameSchema.parse('a-b_c.d1')).toBe('a-b_c.d1');
  });

  it.each(['', '.start', 'end.', 'two..dots', 'has space', 'a@b.com', 'x'.repeat(65), '<script>'])(
    'rejects %j',
    (value) => {
      const r = usernameSchema.safeParse(value);
      expect(r.success).toBe(false);
      if (!r.success) expect(r.error.issues[0]?.message).toBe(AUTH_MESSAGES.usernameInvalid);
    },
  );
});

describe('signInDomainSchema', () => {
  it('accepts the company domains in any case', () => {
    expect(signInDomainSchema.parse(' Upgrate.IN ')).toBe('upgrate.in');
    expect(signInDomainSchema.parse('Upgrate.IN')).toBe('upgrate.in');
  });
  it.each(['example.com', 'evil-upgrate.in', 'upgrate.in.evil.io', ''])('rejects %j', (d) => {
    expect(signInDomainSchema.safeParse(d).success).toBe(false);
  });
});

describe('emailDomainSchema', () => {
  it.each(['gmail.com', 'upgrate.in', 'mail.example.co.uk'])('accepts %j', (d) => {
    expect(emailDomainSchema.safeParse(d).success).toBe(true);
  });
  it.each(['', 'localhost', 'bad domain.com', '-x.com', 'a..b.com', 'x.c'])('rejects %j', (d) => {
    expect(emailDomainSchema.safeParse(d).success).toBe(false);
  });
});

describe('otpSchema', () => {
  const good = '1'.repeat(AUTH_LIMITS.otpLength);
  it('accepts a code of the right length (trimmed)', () => {
    expect(otpSchema().parse(` ${good} `)).toBe(good);
  });
  it('follows the length the API asks for', () => {
    expect(otpSchema(4).parse('1234')).toBe('1234');
    expect(otpSchema(4).safeParse('123456').success).toBe(false);
  });
  it('rejects wrong length, letters and symbols', () => {
    for (const bad of ['', good.slice(1), good + '1', 'abcd'.slice(0, AUTH_LIMITS.otpLength), '12 4', '١٢٣٤']) {
      expect(otpSchema().safeParse(bad).success, bad).toBe(false);
    }
  });
});

describe('AUTH_MESSAGES.codeSent', () => {
  it('pluralises minutes', () => {
    expect(AUTH_MESSAGES.codeSent('a@b.c', 1)).toContain('1 minute.');
    expect(AUTH_MESSAGES.codeSent('a@b.c', 10)).toContain('10 minutes.');
  });
});
