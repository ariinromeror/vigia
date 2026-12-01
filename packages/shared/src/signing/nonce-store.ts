export type NonceCheck = 'ok' | 'replayed' | 'before-start' | 'overloaded';

export interface NonceStore {
  checkAndRemember(nonce: string, timestampS: number, nowMs: number): NonceCheck;
}

export function createNonceStore(opts: { ttlMs: number; max: number; startedAtS: number }): NonceStore {
  // Map keeps insertion order, and expiry grows with insertion time, so purging from the front is enough.
  const seen = new Map<string, number>();

  return {
    checkAndRemember(nonce, timestampS, nowMs) {
      if (timestampS < opts.startedAtS) return 'before-start';
      for (const [key, expiresAt] of seen) {
        if (expiresAt > nowMs) break;
        seen.delete(key);
      }
      if (seen.has(nonce)) return 'replayed';
      if (seen.size >= opts.max) return 'overloaded';
      seen.set(nonce, nowMs + opts.ttlMs);
      return 'ok';
    },
  };
}
