import { createFailureWindow } from '../auth/failure-window.ts';
import type { FailureWindow } from '../auth/failure-window.ts';

const WINDOW_MIN = 10;
const LIMIT = 5;
const LOCK_MS = 15 * 60_000;

export interface CodeLock {
  isLocked: (userId: string, nowMs: number) => boolean;
  /** Notes a wrong code; true when this one locks the user. */
  recordFailure: (userId: string, nowMs: number) => boolean;
}

/** 5 wrong codes in 10 minutes block actions for 15 minutes, per user, in memory. */
export function createCodeLock(): CodeLock {
  const windows = new Map<string, FailureWindow>();
  const lockedUntil = new Map<string, number>();
  return {
    isLocked: (userId, nowMs) => (lockedUntil.get(userId) ?? 0) > nowMs,
    recordFailure(userId, nowMs) {
      let window = windows.get(userId);
      if (!window) {
        window = createFailureWindow(WINDOW_MIN);
        windows.set(userId, window);
      }
      if (window.record(nowMs) < LIMIT) return false;
      lockedUntil.set(userId, nowMs + LOCK_MS);
      windows.delete(userId);
      return true;
    },
  };
}
