import { describe, it, expect } from 'vitest';
import { createNonceStore } from './nonce-store.ts';

const mk = (max = 10) => createNonceStore({ ttlMs: 1000, max, startedAtS: 100 });

describe('nonce store', () => {
  it('accepts a new nonce', () => {
    expect(mk().checkAndRemember('a', 100, 100_000)).toBe('ok');
  });

  it('reports replayed for a repeated nonce', () => {
    const s = mk();
    s.checkAndRemember('a', 100, 100_000);
    expect(s.checkAndRemember('a', 100, 100_500)).toBe('replayed');
  });

  it('rejects timestamps before the store started', () => {
    expect(mk().checkAndRemember('a', 99, 100_000)).toBe('before-start');
  });

  it('forgets nonces after ttl', () => {
    const s = mk();
    s.checkAndRemember('a', 100, 100_000);
    expect(s.checkAndRemember('a', 101, 101_000)).toBe('ok');
  });

  it('reports overloaded when max is reached with live nonces', () => {
    const s = mk(2);
    s.checkAndRemember('a', 100, 100_000);
    s.checkAndRemember('b', 100, 100_100);
    expect(s.checkAndRemember('c', 100, 100_200)).toBe('overloaded');
    expect(s.checkAndRemember('c', 101, 101_050)).toBe('ok');
  });
});
