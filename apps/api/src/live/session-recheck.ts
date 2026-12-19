/** "Look at your session now": every open live socket checks itself at once instead of waiting a minute. */
export interface SessionRecheck {
  request: () => void;
  /** Adds a listener; returns the function that removes it. */
  on: (check: () => void) => () => void;
}

export function createSessionRecheck(): SessionRecheck {
  const listeners = new Set<() => void>();
  return {
    request() {
      for (const check of [...listeners]) {
        try {
          check();
        } catch {
          // One broken socket must not keep the others from checking.
        }
      }
    },
    on(check) {
      listeners.add(check);
      return () => {
        listeners.delete(check);
      };
    },
  };
}
