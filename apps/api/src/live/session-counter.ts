import { MAX_SOCKETS_PER_SESSION } from './close-codes.ts';

export interface SessionCounter {
  /** Returns the release function, or null when the session already has too many sockets. */
  acquire: (sessionKey: string) => (() => void) | null;
  count: (sessionKey: string) => number;
}

/** Counts open live sockets per session (keyed by the session token hash). */
export function createSessionCounter(max: number = MAX_SOCKETS_PER_SESSION): SessionCounter {
  const open = new Map<string, number>();
  return {
    acquire(sessionKey) {
      const current = open.get(sessionKey) ?? 0;
      if (current >= max) return null;
      open.set(sessionKey, current + 1);
      let released = false;
      return () => {
        if (released) return;
        released = true;
        const left = (open.get(sessionKey) ?? 1) - 1;
        if (left <= 0) open.delete(sessionKey);
        else open.set(sessionKey, left);
      };
    },
    count: (sessionKey) => open.get(sessionKey) ?? 0,
  };
}
