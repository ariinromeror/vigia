export type ChangeTopic = 'problems' | 'timeline' | 'status';

export interface ChangeHub {
  notify: (topic: ChangeTopic) => void;
  /** Returns the function that removes the listener. */
  on: (topic: ChangeTopic, fn: () => void) => () => void;
}

/** Tiny in-process bus: ingest says "something changed", live sockets listen. */
export function createChangeHub(): ChangeHub {
  const listeners: Record<ChangeTopic, Set<() => void>> = {
    problems: new Set(),
    timeline: new Set(),
    status: new Set(),
  };
  return {
    notify(topic) {
      for (const fn of listeners[topic]) fn();
    },
    on(topic, fn) {
      listeners[topic].add(fn);
      return () => {
        listeners[topic].delete(fn);
      };
    },
  };
}
