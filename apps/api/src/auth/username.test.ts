import { describe, it, expect } from 'vitest';
import { UsernameError, normalizeUsername } from './username.ts';

describe('normalizeUsername', () => {
  it('trims and lowercases', () => {
    expect(normalizeUsername(' Arin ')).toBe('arin');
  });

  it('rejects names that are too short', () => {
    expect(() => normalizeUsername('ab')).toThrow(UsernameError);
  });

  it('rejects names with spaces', () => {
    expect(() => normalizeUsername('a b')).toThrow(UsernameError);
  });

  it('rejects names that are too long', () => {
    expect(() => normalizeUsername('a'.repeat(33))).toThrow(UsernameError);
  });
});
