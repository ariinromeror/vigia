import type { LiveServerMessage } from '@vigia/shared';
import type { LatestStore } from '../ingest/latest-store.ts';
import type { TrafficLightService } from '../status/traffic-light-service.ts';

export const TRAFFIC_LIGHT_TICK_MS = 5000;

export interface TrafficLightTopic {
  subscribe: () => void;
  unsubscribe: () => void;
  /** Same as unsubscribe; for socket close. */
  dispose: () => void;
}

/** One socket's traffic-light feed: sent on subscribe, then only when the light changes. */
export function createTrafficLightTopic(
  service: TrafficLightService,
  latest: LatestStore,
  send: (message: LiveServerMessage) => void,
  onError: (err: unknown) => void = () => undefined,
): TrafficLightTopic {
  let stop: (() => void) | null = null;

  const subscribe = (): void => {
    if (stop) return;
    let lastSent: string | null = null;
    let active = true;
    const refresh = (): void => {
      service
        .compute()
        .then((data) => {
          const json = JSON.stringify(data);
          if (!active || json === lastSent) return;
          lastSent = json;
          send({ type: 'traffic-light', data });
        })
        .catch(onError);
    };
    const removeListener = latest.onUpdate(refresh);
    // The gatekeeper going silent sends nothing, so time itself must trigger a check.
    const timer = setInterval(refresh, TRAFFIC_LIGHT_TICK_MS);
    stop = () => {
      active = false;
      removeListener();
      clearInterval(timer);
      stop = null;
    };
    refresh();
  };

  const unsubscribe = (): void => {
    stop?.();
  };
  return { subscribe, unsubscribe, dispose: unsubscribe };
}
