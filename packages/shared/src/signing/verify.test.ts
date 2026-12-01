import { describe, it, expect } from 'vitest';
import { signRequest, SIGNATURE_HEADERS } from './sign.ts';
import { verifyRequest } from './verify.ts';
import { createNonceStore } from './nonce-store.ts';

const secret = Buffer.alloc(32, 7);
const T = 1_700_000_000_000;
const base = { audience: 'api', method: 'POST', path: '/v1/x', body: '{"a":1}' } as const;
const store = (startedAtS = 0) => createNonceStore({ ttlMs: 120_000, max: 100, startedAtS });
const signed = (at = T) => signRequest(secret, base, () => at);

describe('verifyRequest', () => {
  it('accepts a fresh signed request', () => {
    const r = verifyRequest(secret, { ...base, headers: signed() }, store(), () => T);
    expect(r).toEqual({ ok: true });
  });

  it('rejects missing headers', () => {
    const r = verifyRequest(secret, { ...base, headers: {} }, store(), () => T);
    expect(r).toEqual({ ok: false, reason: 'missing-headers' });
  });

  it('rejects malformed timestamp and nonce', () => {
    const h = signed();
    const badTs = { ...h, [SIGNATURE_HEADERS.timestamp]: 'abc' };
    const badNonce = { ...h, [SIGNATURE_HEADERS.nonce]: 'xyz' };
    expect(verifyRequest(secret, { ...base, headers: badTs }, store(), () => T)).toEqual({
      ok: false,
      reason: 'missing-headers',
    });
    expect(verifyRequest(secret, { ...base, headers: badNonce }, store(), () => T)).toEqual({
      ok: false,
      reason: 'missing-headers',
    });
  });

  it('rejects a changed body', () => {
    const r = verifyRequest(secret, { ...base, body: 'x', headers: signed() }, store(), () => T);
    expect(r).toEqual({ ok: false, reason: 'bad-signature' });
  });

  it('rejects a changed path', () => {
    const r = verifyRequest(secret, { ...base, path: '/other', headers: signed() }, store(), () => T);
    expect(r).toEqual({ ok: false, reason: 'bad-signature' });
  });

  it('rejects another audience', () => {
    const r = verifyRequest(secret, { ...base, audience: 'gatekeeper', headers: signed() }, store(), () => T);
    expect(r).toEqual({ ok: false, reason: 'bad-signature' });
  });

  it('rejects a signature with the wrong length', () => {
    const headers = { ...signed(), [SIGNATURE_HEADERS.signature]: 'abcd' };
    const r = verifyRequest(secret, { ...base, headers }, store(), () => T);
    expect(r).toEqual({ ok: false, reason: 'bad-signature' });
  });

  it('rejects a timestamp 31 s old', () => {
    const r = verifyRequest(secret, { ...base, headers: signed() }, store(), () => T + 31_000);
    expect(r).toEqual({ ok: false, reason: 'stale' });
  });

  it('rejects a timestamp 31 s in the future', () => {
    const r = verifyRequest(secret, { ...base, headers: signed(T + 31_000) }, store(), () => T);
    expect(r).toEqual({ ok: false, reason: 'future' });
  });

  it('accepts a timestamp 29 s old', () => {
    const r = verifyRequest(secret, { ...base, headers: signed() }, store(), () => T + 29_000);
    expect(r).toEqual({ ok: true });
  });

  it('rejects the same nonce twice', () => {
    const s = store();
    const headers = signed();
    expect(verifyRequest(secret, { ...base, headers }, s, () => T)).toEqual({ ok: true });
    expect(verifyRequest(secret, { ...base, headers }, s, () => T)).toEqual({
      ok: false,
      reason: 'replayed',
    });
  });

  it('rejects requests signed before the store started', () => {
    const s = store(T / 1000 + 5);
    const r = verifyRequest(secret, { ...base, headers: signed() }, s, () => T + 10_000);
    expect(r).toEqual({ ok: false, reason: 'before-start' });
  });

  it('reports overloaded when the store is full', () => {
    const s = createNonceStore({ ttlMs: 120_000, max: 1, startedAtS: 0 });
    verifyRequest(secret, { ...base, headers: signed() }, s, () => T);
    const r = verifyRequest(secret, { ...base, headers: signed() }, s, () => T);
    expect(r).toEqual({ ok: false, reason: 'overloaded' });
  });

  it('bad signature does not consume the nonce', () => {
    const s = store();
    const good = signed();
    const sig = good[SIGNATURE_HEADERS.signature];
    const flipped = (sig[0] === '0' ? '1' : '0') + sig.slice(1);
    const bad = { ...good, [SIGNATURE_HEADERS.signature]: flipped };
    expect(verifyRequest(secret, { ...base, headers: bad }, s, () => T)).toEqual({
      ok: false,
      reason: 'bad-signature',
    });
    expect(verifyRequest(secret, { ...base, headers: good }, s, () => T)).toEqual({ ok: true });
  });
});
