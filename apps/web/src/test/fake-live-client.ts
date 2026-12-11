import type { LiveServerMessage, LiveTopic } from '@vigia/shared';
import type { LiveClient, LiveHandler } from '../live/live-client.ts';

/** A LiveClient test double: tests call push() to deliver a message to subscribers. */
export function fakeLiveClient(): LiveClient & {
  push: (topic: LiveTopic, m: LiveServerMessage) => void;
} {
  const handlers = new Map<string, Set<LiveHandler>>();
  return {
    subscribe: (topic, handler) => {
      const set = handlers.get(topic) ?? new Set<LiveHandler>();
      set.add(handler);
      handlers.set(topic, set);
      return () => set.delete(handler);
    },
    onStatus: () => () => undefined,
    getStatus: () => 'open',
    close: () => undefined,
    push: (topic, message) => {
      handlers.get(topic)?.forEach((handler) => {
        handler(message);
      });
    },
  };
}
