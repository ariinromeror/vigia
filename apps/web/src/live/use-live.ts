import { use, useEffect, useState } from 'react';
import type {
  AppsSnapshot,
  HostStatus,
  LiveServerMessage,
  LiveTopic,
  LogLine,
  TrafficLight,
} from '@vigia/shared';
import type { LiveStatus } from './live-client.ts';
import { LiveContext } from './live-context.ts';

interface TopicData {
  host: HostStatus;
  apps: AppsSnapshot;
  'traffic-light': TrafficLight;
}
export type LiveData<T extends LiveTopic> = T extends keyof TopicData ? TopicData[T] : LogLine;

function payloadOf(message: LiveServerMessage): unknown {
  if (message.type === 'log') return message.line;
  if (message.type === 'error') return null;
  if (message.type === 'problems-changed' || message.type === 'timeline-changed') return null;
  return message.data;
}

/** Latest valid message payload of a topic, plus the connection state. */
export function useLive<T extends LiveTopic>(
  topic: T,
  enabled = true,
): { data: LiveData<T> | null; status: LiveStatus } {
  const client = use(LiveContext);
  const [data, setData] = useState<{ topic: T; value: LiveData<T> } | null>(null);
  const [status, setStatus] = useState<LiveStatus>('connecting');

  useEffect(() => {
    if (!client || !enabled) return;
    setStatus(client.getStatus());
    const offStatus = client.onStatus(setStatus);
    const offTopic = client.subscribe(topic, (message) => {
      const value = payloadOf(message);
      if (value !== null) setData({ topic, value: value as LiveData<T> });
    });
    return () => {
      offStatus();
      offTopic();
    };
  }, [client, topic, enabled]);

  return { data: data?.topic === topic ? data.value : null, status: client ? status : 'closed' };
}
