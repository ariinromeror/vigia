import { describe, it, expect } from 'vitest';
import { canonicalString, sha256Hex } from './canonical.ts';

describe('canonical', () => {
  it('joins the six fields with newlines and uppercases the method', () => {
    const s = canonicalString({
      audience: 'api',
      method: 'post',
      path: '/x',
      timestamp: 1700000000,
      nonce: 'abc',
      bodySha256: 'def',
    });
    expect(s).toBe('api\nPOST\n/x\n1700000000\nabc\ndef');
  });

  it('hashes the body as sha256 hex', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });
});
