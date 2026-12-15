import { describe, expect, it } from 'vitest';
import { sanitizeInput, wordCount } from './sanitize';

describe('sanitizeInput', () => {
  it('strips control and invisible characters', () => {
    expect(sanitizeInput('a\u0000b\u200Bc\u202Ed\uFEFF')).toBe('abcd');
  });

  it('removes markup-looking tags but keeps a plain less-than sign', () => {
    expect(sanitizeInput('hi <script>alert(1)</script>')).toBe('hi script>alert(1)/script>');
    expect(sanitizeInput('5 < 6')).toBe('5 < 6');
  });

  it('turns newlines into spaces except in multiline fields', () => {
    expect(sanitizeInput('a\nb\tc', 'text')).toBe('a b c');
    expect(sanitizeInput('a\nb', 'multiline')).toBe('a\nb');
  });

  it('keeps only digits, + ( ) - and spaces in a phone number', () => {
    expect(sanitizeInput('+91 (98765)-43210 ext', 'phone')).toBe('+91 (98765)-43210 ');
  });

  it('lower-cases emails and drops spaces and other characters', () => {
    expect(sanitizeInput(' Asha.Rao+x@Example.COM ', 'email')).toBe('asha.rao+x@example.com');
  });

  it('upper-cases codes and drops anything but A-Z 0-9 _ -', () => {
    expect(sanitizeInput('ld-001 / x!', 'code')).toBe('LD-001X');
  });

  it('keeps only digits in a number field', () => {
    expect(sanitizeInput('1,20,000.50', 'number')).toBe('12000050');
  });

  it('removes characters that could break out of a url', () => {
    expect(sanitizeInput('https://a.com/x y"<z>', 'url')).toBe('https://a.com/xyz');
  });

  it('strips dangerous characters from names but keeps accents and punctuation', () => {
    expect(sanitizeInput('  José O\'Neil; {x}', 'name')).toBe("José O'Neil x");
  });

  it('returns an empty string unchanged', () => {
    expect(sanitizeInput('', 'email')).toBe('');
  });
});

describe('wordCount', () => {
  it.each([
    ['', 0],
    ['   ', 0],
    ['one', 1],
    ['  two   words ', 2],
    ['a\nb\tc', 3],
  ])('counts %j as %i', (text, n) => {
    expect(wordCount(text)).toBe(n);
  });
});
