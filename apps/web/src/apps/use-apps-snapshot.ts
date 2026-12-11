import { useCallback, useEffect, useState } from 'react';
import type { AppInfo, AppsSnapshot } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';
import { useLive } from '../live/use-live.ts';

/** Containers from the live feed; GET /api/apps fills in until the first live message arrives. */
export function useAppsSnapshot(): {
  apps: AppInfo[] | null;
  failed: boolean;
  retry: () => void;
} {
  const live = useLive('apps').data;
  const [fallback, setFallback] = useState<AppsSnapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch('/api/apps')
      .then((body) => {
        if (!active) return;
        setFallback((body as { snapshot: AppsSnapshot }).snapshot);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);
  const snapshot = live ?? fallback;
  return { apps: snapshot?.apps ?? null, failed: snapshot === null && failed, retry };
}
