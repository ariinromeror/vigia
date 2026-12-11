import { useCallback, useEffect, useState } from 'react';
import type { WebCheck } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';

/** Watched webs from GET /api/checks. `reload` asks again after adding or deleting one. */
export function useChecks(): { checks: WebCheck[] | null; reload: () => void } {
  const [checks, setChecks] = useState<WebCheck[] | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch('/api/checks')
      .then((body) => {
        if (active) setChecks(body as WebCheck[]);
      })
      .catch(() => {
        if (active) setChecks((current) => current ?? []);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);
  return { checks, reload };
}
