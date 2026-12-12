import type { LiveClientMessage, LiveServerMessage } from '@vigia/shared';
import type { LatestKind, LatestStore } from '../ingest/latest-store.ts';
import type { LogRelay } from './log-relay.ts';
import type { ChangeHub } from './change-hub.ts';
import { createChangeTopics } from './change-topics.ts';
import { createLogTopics } from './log-topics.ts';
import { createTrafficLightTopic } from './traffic-light-topic.ts';
import type { TrafficLightService } from '../status/traffic-light-service.ts';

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
  trafficLight: TrafficLightService,
  changes: ChangeHub,
  send: (message: LiveServerMessage) => void,
): Subscriptions {
  const topics = new Set<string>();
  const logTopics = createLogTopics(logs, send);
  const changeTopics = createChangeTopics(changes, send);
  const lightTopic = createTrafficLightTopic(trafficLight, latest, send);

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
      lightTopic.dispose();
      changeTopics.dispose();
    },
    handle({ type, topic }) {
      if (topic.startsWith(LOGS_PREFIX)) {
        const app = topic.slice(LOGS_PREFIX.length);
        if (type === 'subscribe') logTopics.subscribe(app);
        else logTopics.unsubscribe(app);
        return;
      }
      if (topic === 'traffic-light') {
        if (type === 'subscribe') lightTopic.subscribe();
        else lightTopic.unsubscribe();
        return;
      }
      if (topic === 'problems' || topic === 'timeline') {
        if (type === 'subscribe') changeTopics.subscribe(topic);
        else changeTopics.unsubscribe(topic);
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
