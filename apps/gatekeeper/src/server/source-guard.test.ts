import { describe, expect, it } from 'vitest';
import { isAllowedSource } from './source-guard.ts';

describe('isAllowedSource', () => {
  it('accepts only the api ip', () => {
    expect(isAllowedSource('172.30.0.10', '172.30.0.10')).toBe(true);
    expect(isAllowedSource('172.30.0.11', '172.30.0.10')).toBe(false);
  });

  it('normalises IPv4-mapped IPv6 addresses', () => {
    expect(isAllowedSource('::ffff:172.30.0.10', '172.30.0.10')).toBe(true);
    expect(isAllowedSource('::ffff:172.30.0.11', '172.30.0.10')).toBe(false);
  });

  it('rejects an undefined address', () => {
    expect(isAllowedSource(undefined, '172.30.0.10')).toBe(false);
  });

  it('matches an IPv6 api ip', () => {
    expect(isAllowedSource('fd00::10', 'fd00::10')).toBe(true);
    expect(isAllowedSource('fd00::11', 'fd00::10')).toBe(false);
  });
});
