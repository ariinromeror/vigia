import { describe, expect, it } from 'vitest';
import { hashSetupCode, newSetupCode, normalizeSetupCode } from './setup-code.ts';

describe('newSetupCode', () => {
  it('has the form XXXX-XXXX-XXXX with Crockford letters only', () => {
    for (let i = 0; i < 50; i++) {
      expect(newSetupCode()).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    }
  });

  it('is different every time', () => {
    expect(newSetupCode()).not.toBe(newSetupCode());
  });
});

describe('normalizeSetupCode', () => {
  it('code is normalized (spaces, dashes, lowercase)', () => {
    expect(normalizeSetupCode(' abcd-efgh jkmn ')).toBe('ABCDEFGHJKMN');
  });

  it('maps look-alike letters like Crockford', () => {
    expect(normalizeSetupCode('o-i-l')).toBe('011');
  });
});

describe('hashSetupCode', () => {
  it('hashes the normalized code as sha256 hex', () => {
    const hash = hashSetupCode('ABCD-EFGH-JKMN');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSetupCode(' abcd efgh jkmn')).toBe(hash);
  });

  it('does not contain the code', () => {
    expect(hashSetupCode('ABCD-EFGH-JKMN')).not.toContain('abcd');
  });
});
