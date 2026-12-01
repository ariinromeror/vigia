import { createHash } from 'node:crypto';

export type Audience = 'gatekeeper' | 'api';

export interface CanonicalParts {
  audience: Audience;
  method: string;
  path: string;
  timestamp: number;
  nonce: string;
  bodySha256: string;
}

/** Exact string that gets signed. Timestamp is Unix seconds. */
export function canonicalString(p: CanonicalParts): string {
  return [p.audience, p.method.toUpperCase(), p.path, String(p.timestamp), p.nonce, p.bodySha256].join('\n');
}

export function sha256Hex(body: string): string {
  return createHash('sha256').update(body, 'utf8').digest('hex');
}
