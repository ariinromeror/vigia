import { timingSafeEqual } from 'node:crypto';
import { canonicalString, sha256Hex, type Audience } from './canonical.ts';
import type { NonceStore } from './nonce-store.ts';
import { SIGNATURE_HEADERS, computeSignature } from './sign.ts';

export const MAX_SKEW_S = 30;

export type VerifyFailure =
  | 'missing-headers'
  | 'bad-signature'
  | 'stale'
  | 'future'
  | 'replayed'
  | 'before-start'
  | 'overloaded';

export function verifyRequest(
  secret: Buffer,
  req: {
    audience: Audience;
    method: string;
    path: string;
    body: string;
    headers: Record<string, string | undefined>;
  },
  store: NonceStore,
  now: () => number = Date.now,
): { ok: true } | { ok: false; reason: VerifyFailure } {
  const tsRaw = req.headers[SIGNATURE_HEADERS.timestamp];
  const nonce = req.headers[SIGNATURE_HEADERS.nonce];
  const signature = req.headers[SIGNATURE_HEADERS.signature];
  if (
    tsRaw === undefined ||
    nonce === undefined ||
    signature === undefined ||
    !/^\d+$/.test(tsRaw) ||
    !/^[0-9a-f]{32}$/.test(nonce)
  ) {
    return { ok: false, reason: 'missing-headers' };
  }

  const ts = Number(tsRaw);
  const nowS = Math.floor(now() / 1000);
  if (nowS - ts > MAX_SKEW_S) return { ok: false, reason: 'stale' };
  if (ts - nowS > MAX_SKEW_S) return { ok: false, reason: 'future' };

  if (!/^[0-9a-f]{64}$/.test(signature)) return { ok: false, reason: 'bad-signature' };
  const expected = computeSignature(
    secret,
    canonicalString({
      audience: req.audience,
      method: req.method,
      path: req.path,
      timestamp: ts,
      nonce,
      bodySha256: sha256Hex(req.body),
    }),
  );
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) {
    return { ok: false, reason: 'bad-signature' };
  }

  // Only a valid signature may consume a nonce.
  const check = store.checkAndRemember(nonce, ts, now());
  if (check !== 'ok') return { ok: false, reason: check };
  return { ok: true };
}
