import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api/api-fetch.ts';

export interface PushDevice {
  id: string;
  label: string;
  createdAt: string;
  lastOkAt: string | null;
  lastError: string | null;
}

/** Phones that receive alerts. Call reload() after activating this one. */
export function usePushDevices() {
  const [devices, setDevices] = useState<PushDevice[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch('/api/push/subscriptions')
      .then((body) => {
        if (!active) return;
        setDevices((body as { items: PushDevice[] }).items);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);
  return { devices, failed, reload };
}
