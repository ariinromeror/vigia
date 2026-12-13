import { useCallback, useEffect, useState } from 'react';
import type { BackupsOverview } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';

/** The backups overview. There is no live channel for backups: it loads once and can be retried. */
export function useBackups() {
  const [data, setData] = useState<BackupsOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch('/api/backups')
      .then((body) => {
        if (!active) return;
        setData(body as BackupsOverview);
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
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);
  return { data, failed, retry };
}
