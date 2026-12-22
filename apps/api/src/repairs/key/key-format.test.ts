import { describe, expect, it } from 'vitest';
import { REPAIRER_KEY_RE, hashRepairerKey, newRepairerKey } from './key-format.ts';

describe('newRepairerKey', () => {
  it('makes a key with the vgr_ format and 47 characters', () => {
    const { key, prefix } = newRepairerKey();
    expect(key).toMatch(REPAIRER_KEY_RE);
    expect(key).toHaveLength(47);
    expect(prefix).toBe(key.slice(0, 8));
  });

  it('makes a different key every time', () => {
    expect(newRepairerKey().key).not.toBe(newRepairerKey().key);
  });

  it('gives the sha256 hex of the key as hash', () => {
    const { key, hash } = newRepairerKey();
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashRepairerKey(key)).toBe(hash);
  });
});

describe('REPAIRER_KEY_RE', () => {
  it.each(['', 'vgr_short', `vgr_${'a'.repeat(44)}`, `xyz_${'a'.repeat(43)}`, `vgr_${'a'.repeat(42)}+`])(
    'refuses %s',
    (bad) => {
      expect(REPAIRER_KEY_RE.test(bad)).toBe(false);
    },
  );
});
