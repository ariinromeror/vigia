import { createHmac, randomBytes } from 'node:crypto';
import { canonicalString, sha256Hex, type Audience } from './canonical.ts';

export const SIGNATURE_HEADERS = {
  timestamp: 'x-vigia-timestamp',
  nonce: 'x-vigia-nonce',
  signature: 'x-vigia-signature',
} as const;

export function computeSignature(secret: Buffer, canonical: string): Buffer {
  return createHmac('sha256', secret).update(canonical, 'utf8').digest();
}

export function signRequest(
  secret: Buffer,
  req: { audience: Audience; method: string; path: string; body: string },
  now: () => number = Date.now,
): Record<'x-vigia-timestamp' | 'x-vigia-nonce' | 'x-vigia-signature', string> {
  const timestamp = Math.floor(now() / 1000);
  const nonce = randomBytes(16).toString('hex');
  const canonical = canonicalString({
    audience: req.audience,
    method: req.method,
    path: req.path,
    timestamp,
    nonce,
    bodySha256: sha256Hex(req.body),
  });
  return {
    'x-vigia-timestamp': String(timestamp),
    'x-vigia-nonce': nonce,
    'x-vigia-signature': computeSignature(secret, canonical).toString('hex'),
  };
}
