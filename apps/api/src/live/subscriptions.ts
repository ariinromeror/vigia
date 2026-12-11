import type { LiveClientMessage, LiveServerMessage } from '@vigia/shared';
import type { LatestKind, LatestStore } from '../ingest/latest-store.ts';
import type { LogRelay } from './log-relay.ts';
import { createLogTopics } from './log-topics.ts';

export interface Subscriptions {
  handle: (message: LiveClientMessage) => void;
  /** Removes the listener on the latest store and stops the log streams. */
  dispose: () => void;
}

const LOGS_PREFIX = 'logs:';

/** Which topics one socket follows, and what is sent to it when the latest store changes. */
export function createSubscriptions(
  latest: LatestStore,
  logs: LogRelay,
  send: (message: LiveServerMessage) => void,
): Subscriptions {
  const topics = new Set<string>();
  const logTopics = createLogTopics(logs, send);

  const sendLatest = (kind: LatestKind): void => {
    if (kind === 'host') {
      const host = latest.getHost();
      if (host) send({ type: 'host', data: host.status });
    } else {
      const apps = latest.getApps();
      if (apps) send({ type: 'apps', data: apps.snapshot });
    }
  };

  const removeListener = latest.onUpdate((kind) => {
    if (topics.has(kind)) sendLatest(kind);
  });

  return {
    dispose() {
      removeListener();
      logTopics.dispose();
    },
    handle({ type, topic }) {
      if (topic.startsWith(LOGS_PREFIX)) {
        const app = topic.slice(LOGS_PREFIX.length);
        if (type === 'subscribe') logTopics.subscribe(app);
        else logTopics.unsubscribe(app);
        return;
      }
      if (type === 'unsubscribe') {
        topics.delete(topic);
        return;
      }
      topics.add(topic);
      if (topic === 'host' || topic === 'apps') sendLatest(topic);
    },
  };
}
