import { useCallback, useEffect, useState } from 'react';
import type { AppInfo, AppsSnapshot } from '@vigia/shared';
import { apiFetch, ApiRequestError } from '../api/api-fetch.ts';
import { useLive } from '../live/use-live.ts';

/** The API answers this until the gatekeeper has sent its first report. */
function isNoData(error: unknown): boolean {
  if (!(error instanceof ApiRequestError)) return false;
  return (error.body as { error?: unknown } | undefined)?.error === 'NO_DATA';
}

/** Containers from the live feed; GET /api/apps fills in until the first live message arrives. */
export function useAppsSnapshot(): {
  apps: AppInfo[] | null;
  failed: boolean;
  /** Failed only because no report has arrived yet. */
  noData: boolean;
  retry: () => void;
} {
  const live = useLive('apps').data;
  const [fallback, setFallback] = useState<AppsSnapshot | null>(null);
  const [failure, setFailure] = useState<'noData' | 'error' | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch('/api/apps')
      .then((body) => {
        if (!active) return;
        setFallback((body as { snapshot: AppsSnapshot }).snapshot);
        setFailure(null);
      })
      .catch((error: unknown) => {
        if (active) setFailure(isNoData(error) ? 'noData' : 'error');
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);
  const snapshot = live ?? fallback;
  return {
    apps: snapshot?.apps ?? null,
    failed: snapshot === null && failure !== null,
    noData: snapshot === null && failure === 'noData',
    retry,
  };
}
