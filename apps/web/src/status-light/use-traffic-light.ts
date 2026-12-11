import { useEffect, useState } from 'react';
import { TrafficLight } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';
import { useLive } from '../live/use-live.ts';

export interface TrafficLightState {
  light: TrafficLight | null;
  /** ISO time of the last host measurement the server received, if known. */
  lastKnownAt: string | null;
  loading: boolean;
  failed: boolean;
}

/** Initial load from the API, then the live channel keeps it current. */
export function useTrafficLight(): TrafficLightState {
  const live = useLive('traffic-light').data;
  const [initial, setInitial] = useState<TrafficLight | null>(null);
  const [failed, setFailed] = useState(false);
  const [lastKnownAt, setLastKnownAt] = useState<string | null>(null);
  const light = live ?? initial;
  const silent = light?.reasons.some((reason) => reason.code === 'gatekeeper-silent') ?? false;

  useEffect(() => {
    let active = true;
    apiFetch('/api/status/traffic-light')
      .then((body) => {
        if (active) setInitial(TrafficLight.parse(body));
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!silent) return;
    let active = true;
    apiFetch('/api/host/status')
      .then((body) => {
        const received = (body as { receivedAt?: unknown } | undefined)?.receivedAt;
        if (active && typeof received === 'string') setLastKnownAt(received);
      })
      .catch(() => undefined); // 503 NO_DATA: the phrase simply omits the time
    return () => {
      active = false;
    };
  }, [silent]);

  return {
    light,
    lastKnownAt,
    loading: light === null && !failed,
    failed: light === null && failed,
  };
}
