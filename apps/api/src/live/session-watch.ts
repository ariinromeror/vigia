import type { Db } from '@vigia/db';
import { peekSession } from '../auth/peek-session.ts';
import type { SessionRecheck } from './session-recheck.ts';

export interface SessionWatchDeps {
  db: Db;
  clock: () => number;
  intervalMs: number;
  /** Lets the API ask every socket to check now, e.g. when a key is removed. */
  recheck: SessionRecheck;
}

/**
 * Re-checks a session on a timer, and whenever the API asks for it, read-only
 * (peekSession), so live data never keeps a session alive. Calls onExpired once
 * when it is no longer valid.
 * Returns the function that stops the timer.
 */
export function watchSession(
  deps: SessionWatchDeps,
  token: string,
  onExpired: () => void,
): () => void {
  let stopped = false;
  const check = (): void => {
    void peekSession(deps.db, token, deps.clock()).then(
      (session) => {
        if (!stopped && session === null) onExpired();
      },
      // A failed lookup must not leave a socket open on an unknown session.
      () => {
        if (!stopped) onExpired();
      },
    );
  };
  const timer = setInterval(check, deps.intervalMs);
  const unsubscribe = deps.recheck.on(check);
  return () => {
    stopped = true;
    clearInterval(timer);
    unsubscribe();
  };
}
