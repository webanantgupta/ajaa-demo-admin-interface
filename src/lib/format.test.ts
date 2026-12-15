import { describe, expect, it } from 'vitest';
import { formatDateTime, formatListDate } from './format';
import { formatBytes } from './upload';

describe('formatListDate', () => {
  it('formats an ISO timestamp as dd-mm-yyyy', () => {
    expect(formatListDate('2026-03-07T10:20:30Z')).toBe('07-03-2026');
    expect(formatListDate('2026-12-31')).toBe('31-12-2026');
  });
  it.each([null, undefined, '', 'garbage'])('shows a dash for %j', (v) => {
    expect(formatListDate(v as string | null | undefined)).toBe('—');
  });
});

describe('formatDateTime', () => {
  it('shows a dash when there is no date', () => {
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime(undefined)).toBe('—');
  });
  it('formats a real timestamp with the year', () => {
    expect(formatDateTime('2026-03-07T10:20:30Z')).toMatch(/2026/);
  });
});

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [1023, '1023 B'],
    [1024, '1 KB'],
    [1024 * 1024, '1.0 MB'],
    [5.5 * 1024 * 1024, '5.5 MB'],
  ])('formats %i bytes as %s', (n, text) => {
    expect(formatBytes(n)).toBe(text);
  });
});
