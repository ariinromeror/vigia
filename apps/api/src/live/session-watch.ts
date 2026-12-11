import type { Db } from '@vigia/db';
import { peekSession } from '../auth/peek-session.ts';

export interface SessionWatchDeps {
  db: Db;
  clock: () => number;
  intervalMs: number;
}

/**
 * Re-checks a session on a timer, read-only (peekSession), so live data never
 * keeps a session alive. Calls onExpired once when it is no longer valid.
 * Returns the function that stops the timer.
 */
export function watchSession(
  deps: SessionWatchDeps,
  token: string,
  onExpired: () => void,
): () => void {
  let stopped = false;
  const timer = setInterval(() => {
    void peekSession(deps.db, token, deps.clock()).then(
      (session) => {
        if (!stopped && session === null) onExpired();
      },
      // A failed lookup must not leave a socket open on an unknown session.
      () => {
        if (!stopped) onExpired();
      },
    );
  }, deps.intervalMs);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
