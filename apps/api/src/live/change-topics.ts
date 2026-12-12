import type { LiveServerMessage } from '@vigia/shared';
import type { ChangeHub, ChangeTopic } from './change-hub.ts';

export const CHANGE_WAIT_MS = 500;

/** Topics a socket can follow; `status` is only notified inside the server for now. */
export type LiveChangeTopic = Exclude<ChangeTopic, 'status'>;

export interface ChangeTopics {
  subscribe: (topic: LiveChangeTopic) => void;
  unsubscribe: (topic: LiveChangeTopic) => void;
  dispose: () => void;
}

/** One socket's problems/timeline feed: a burst of changes becomes one message per 500 ms. */
export function createChangeTopics(
  hub: ChangeHub,
  send: (message: LiveServerMessage) => void,
): ChangeTopics {
  const active = new Map<LiveChangeTopic, { off: () => void; timer: NodeJS.Timeout | null }>();

  const unsubscribe = (topic: LiveChangeTopic): void => {
    const entry = active.get(topic);
    if (!entry) return;
    entry.off();
    if (entry.timer) clearTimeout(entry.timer);
    active.delete(topic);
  };

  return {
    subscribe(topic) {
      if (active.has(topic)) return;
      const entry: { off: () => void; timer: NodeJS.Timeout | null } = {
        off: () => undefined,
        timer: null,
      };
      entry.off = hub.on(topic, () => {
        if (entry.timer) return;
        entry.timer = setTimeout(() => {
          entry.timer = null;
          send({ type: `${topic}-changed` });
        }, CHANGE_WAIT_MS);
      });
      active.set(topic, entry);
    },
    unsubscribe,
    dispose() {
      for (const topic of [...active.keys()]) unsubscribe(topic);
    },
  };
}
